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
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::

> **Complexity**: `[MEDIUM]` - Most common troubleshooting scenarios
>
> **Time to Complete**: 45-55 minutes — an unmeasured planning estimate for the reading, guided exercises, and reflection. Fixture setup, image pulls, retries, and optional drills can extend it.
>
> **Prerequisites**: Module 5.1 (Troubleshooting Methodology), Module 2.1-2.7 (Workloads)

> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson updated for Kubernetes 1.37 on 2026-11-29; the Sources section names what was checked. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

The guided exercises practice these skills:

- **Explain** a configured process exit using observed container state, exit code, and available previous logs, then compare it with a separate corrected Pod.
- **Connect** a missing ConfigMap volume to observed Events and verify the Pod after creating the named ConfigMap.
- **Trace** the guided bad-image Deployment rollout through ReplicaSet and Pod evidence, then verify rollback to two ready replicas.
- **Distinguish** observed `OOMKilled` evidence from other exits and verify the comparison Pod's allocation marker and matching state samples over the bounded observation interval.

Secrets, probes, init containers, and multi-container debugging are conceptual recognition topics here. Their explanations and quiz questions do not establish that you have completed practical diagnosis of those failure families. The hosted scenario link and duration metadata are not independent execution or timing measurements.

---

## Why This Module Matters

Hypothetical scenario: you are the administrator on duty during a release window, and a team tells you that their new web Deployment is "down" even though the YAML applied without errors. The first Pod shows `ImagePullBackOff`, the second Pod is stuck in `ContainerCreating`, and a third Pod briefly reaches `Running` before returning to `CrashLoopBackOff`. None of those states tells you the full answer by itself, but each one tells you where Kubernetes was in the startup path when the failure became visible.

Application failure troubleshooting is where Kubernetes stops feeling like a collection of object definitions and starts behaving like an operating system for distributed processes. The scheduler, kubelet, container runtime, registry, volume plugins, probes, and controller loops all leave evidence in different places. If you jump straight to editing YAML, you may fix the symptom that happened to be visible first while missing the root cause that will return on the next rollout.

The guided crash, missing ConfigMap, rollout, and memory exercises practice a repeatable diagnostic path: inspect state, gather the relevant evidence, explain a proposed change, and verify the result. The wider examples introduce other configuration and probe failures without reproducing each one. Ask which Kubernetes component was trying to do work, what it actually reported, and what object you should inspect next.

The restaurant kitchen analogy is still useful, provided we use it carefully. A Pod is like an order moving through a kitchen: the order must be accepted, ingredients must be available, prep steps must complete, the dish must stay hot, and the waiter must know when it is ready to serve. A bad image is a bad recipe, a missing ConfigMap is a missing ingredient, an OOM kill is a cook running out of counter space, and a probe mistake is a waiter asking whether the dish is ready before it has finished cooking.

The same analogy also explains why ordering matters during troubleshooting. If the kitchen never received the order, checking whether the chef seasoned the dish is wasted effort. If the ingredients never arrived, tasting the sauce is impossible. Kubernetes gives you similar checkpoints, and disciplined operators honor those checkpoints before chasing application-level theories. That discipline matters under exam pressure because each minute spent in the wrong layer reduces the time available for the simple fix.

You should also notice the difference between repair and explanation. Repair gets the workload healthy again, but explanation proves why the chosen repair was correct. A strong administrator can say, "The Pod was scheduled, kubelet could not mount a ConfigMap volume, Events named `app-settings`, the ConfigMap was missing in this namespace, and creating it allowed the container to start." That sentence is more valuable than "I created a ConfigMap and it worked," because it can be reviewed, taught, and repeated.

## Reading the Pod Startup Path

Outside the guided exercise, Bash blocks and practice drills are reference templates, not a second executed lab. Replace every `<...>` placeholder before use: select a known disposable kubeconfig and context, the intended namespace and object name, and the specific app or init container. Keep the same target in both sides of a pipeline and nested lookups. Commands that change objects require a diagnosed cause; do not run these blocks as a bundle.

[Explicit container selection](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/#options) avoids an annotation or first-container default targeting the wrong container. JSONPath examples with `[0]` inspect only the first app container; confirm its name or select the intended container before interpreting the value. Container commands require their binaries in that actual image, including `sh` for shell commands and `cat` for file reads; missing tools are not application-health evidence. Do not install tools automatically as part of diagnosis.

Kubernetes surfaces application failures as status words, but those words are shorthand for checkpoints in a longer path. A Pod starts with scheduling, then kubelet preparation, then image pulls and volume setup, then init containers, then app containers, then readiness gates. Treating those checkpoints as a timeline prevents a common beginner mistake: looking at container logs when the container has never started, or editing a Deployment image when the scheduler never found a node.

The startup sequence below is the first protected diagnostic asset from the original lesson. Keep it in mind as a map rather than as a list of commands. When the Pod has no node yet, the scheduler and cluster capacity are the likely focus. When the Pod has a node but is stuck during creation, kubelet preparation, image pulling, volume mounting, ConfigMaps, Secrets, or CNI setup become more likely. When the Pod has a restart count, the application process or a liveness probe has entered the story.

This timeline also helps you interpret missing evidence. Empty application logs are meaningful only if the container actually started. No restart count is meaningful only if the Pod reached the stage where a process could restart. A Deployment with unavailable replicas is meaningful only after you connect it to the Pods created by the newest ReplicaSet. Absence of evidence is not the same thing as evidence of absence; it often means you are asking the wrong layer for information.

```text
┌──────────────────────────────────────────────────────────────┐
│                    POD STARTUP SEQUENCE                       │
│                                                               │
│   1. Scheduling     2. Preparation      3. Startup           │
│   ┌──────────┐     ┌──────────────┐    ┌──────────────┐     │
│   │ Pending  │────▶│ Container    │───▶│ Init         │     │
│   │          │     │ Creating     │    │ Containers   │     │
│   └──────────┘     └──────────────┘    └──────────────┘     │
│        │                  │                   │              │
│        ▼                  ▼                   ▼              │
│   • Node selection   • Pull images      • Run in order      │
│   • Resource check   • Mount volumes    • Regular: exit 0   │
│   • Taints/affinity  • Setup network    • Sidecar: started  │
│                                                               │
│   4. Running         5. Ready                                │
│   ┌──────────────┐  ┌──────────────┐                        │
│   │ Main         │─▶│ Readiness    │                        │
│   │ Containers   │  │ Probes Pass  │                        │
│   └──────────────┘  └──────────────┘                        │
│        │                   │                                 │
│        ▼                   ▼                                 │
│   • Start all         • Pod marked Ready                    │
│   • Run probes        • Endpoint ready                      │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Step 3 has two kinds of init container. A regular init container must run to completion and exit `0` before the next one starts. A [native sidecar](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) is an init container with `restartPolicy: Always`: it keeps running for the life of the Pod, and the kubelet starts the next init container once the sidecar has started, which means after its startup probe succeeds if it has one. A sidecar that is running normally is therefore never the init container the Pod is waiting for to exit.

The fastest first command is usually `kubectl describe pod`, not because it is elegant, but because it joins several sources of truth in one place. It shows scheduling decisions, volume mount failures, image pull messages, probe failures, restart reasons, and recent Events. If the Pod has not been scheduled, this command tells you whether the scheduler rejected every node because of requests, taints, selectors, affinity, or persistent volume constraints.

On the Kubernetes {{exam-version cka}} exam cluster, as on any current cluster, Events remain one of the highest-signal sources for startup failures because they are emitted by the components attempting the work. The scheduler explains why placement failed. Kubelet explains why preparation failed. The container runtime reports pull and start problems through kubelet. Controllers explain rollout progress at a higher level. Reading Events is not a beginner shortcut; it is how you ask the responsible component to describe what it just tried.

Since kubectl 1.36, `kubectl describe` prints related Events by default only when the request resolves to exactly one object. A selector or list that matches several objects, such as `kubectl describe pods -l app=web` on a three-replica Deployment, omits the Events section. So does a name that matches no object exactly, which kubectl then treats as a prefix and expands to matching Pods, even when only one Pod matches. Add `--show-events=true` whenever you cannot be sure the request resolves to one object, or describe a Pod by its full name. An Events section that is missing for that reason is not evidence that nothing happened. <!-- exam-version-literal: historical 1.36 -->

Phase `Pending` is not the same as unscheduled. A Pod's phase stays `Pending` until it is bound to a node and its containers have been created, so a Pod that already has a node and waits for an image pull or a volume mount is also `Pending`. kubectl's STATUS column then shows the more specific waiting reason, such as `ContainerCreating` or `ErrImagePull`. Check whether the scheduler has placed the Pod before you choose a layer: an empty `.spec.nodeName` and a `PodScheduled` condition of `False` mean the scheduler has not placed it.

```bash
# Has the scheduler placed the Pod? (node name, then PodScheduled status)
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{.spec.nodeName}{"\t"}{.status.conditions[?(@.type=="PodScheduled")].status}{"\n"}'

# Check why an unscheduled pod is pending
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <pod> | grep -A 10 Events
```

An unscheduled Pod is a scheduling problem until evidence proves otherwise. The scheduler does not ask whether a node has free memory in the casual sense; it evaluates declared requests, taints, affinity, selectors, and volume rules. That is why a node may have unused physical memory while the scheduler still reports `Insufficient memory`: previously scheduled Pods have already reserved the allocatable budget through their requests.

The practical trap is to treat an unscheduled Pod as a reason to change container internals. An image tag, command, environment variable, or liveness probe does not matter until a node has accepted the Pod. If Events mention requests, the repair belongs to resource requests or cluster capacity. If Events mention taints, the repair belongs to tolerations or node selection. If Events mention PVC binding, the repair belongs to storage. This keeps the fix close to the layer that rejected the Pod.

| Message | Cause | Solution |
|---------|-------|----------|
| `0/3 nodes available` | No suitable nodes | Check node taints, affinity rules |
| `Insufficient cpu` | Not enough CPU | Reduce requests or add capacity |
| `Insufficient memory` | Not enough memory | Reduce requests or add capacity |
| `node(s) had taint that pod didn't tolerate` | Taints blocking | Add tolerations or remove taints |
| `node(s) didn't match node selector` | nodeSelector mismatch | Fix labels or selector |
| `persistentvolumeclaim not found` | PVC missing | Create PVC |
| `persistentvolumeclaim not bound` | No matching PV | Check StorageClass, create PV |

The supporting commands should match the hypothesis produced by Events. If Events mention insufficient resources, inspect node allocation and metrics. If Events mention taints or node selectors, inspect labels and taints. If Events mention PVC binding, inspect the claim and its StorageClass. Copying a generic command bundle into the terminal is slower than using the Event message as a searchlight.

```bash
# Check node resources
kubectl --kubeconfig <kubeconfig> --context <context> describe nodes | grep -A 5 "Allocated resources"
kubectl --kubeconfig <kubeconfig> --context <context> top nodes

# Check node taints
kubectl --kubeconfig <kubeconfig> --context <context> get nodes -o custom-columns='NAME:.metadata.name,TAINTS:.spec.taints[*].key'

# Check node labels (for nodeSelector)
kubectl --kubeconfig <kubeconfig> --context <context> get nodes --show-labels
```

`ContainerCreating` means the scheduler has already placed the Pod on a node, so the investigation moves from the scheduler to kubelet preparation. At this stage kubelet may be pulling images, mounting volumes, reading ConfigMaps and Secrets, preparing the network namespace, and asking the container runtime to create containers. Logs are often empty here because the main process has not started yet.

The Pod's `PodReadyToStartContainers` condition, stable since Kubernetes 1.37, splits preparation in two. The kubelet sets it to `True` after sandbox creation, network configuration and volume mounting are complete; image pulls and container creation come after that point. While it is `False`, Kubernetes 1.37 adds a message saying why the sandbox is not ready, for example `no pod sandbox exists` or `pod sandbox has no IP address`. A `False` condition keeps the search on the sandbox, the CNI and volume setup, so read the Events for a `FailedMount` as well. A `True` condition on a Pod that is still waiting moves the search to image pulls and container configuration. <!-- exam-version-literal: historical 1.37 -->

```bash
# Read the sandbox condition and its message
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{range .status.conditions[?(@.type=="PodReadyToStartContainers")]}{.status}{"\t"}{.message}{"\n"}{end}'
```

Kubelet preparation failures are often caused by dependencies that look small in YAML but are mandatory at runtime. A single misspelled Secret name can prevent an otherwise perfect image from starting. A PVC that is not bound can block the volume mount. A private image without a usable pull Secret can stop the process before your application code exists. The YAML may be syntactically valid while still describing a workload that cannot be materialized on the node.

**Pause and predict:** if a Pod is stuck in `ContainerCreating` for several minutes and the application logs are empty, which external dependency is most likely blocking the transition from Pod specification to runnable container?

<details>
<summary>Check your prediction</summary>

Kubelet is still preparing an image pull, a volume mount, a Secret, a ConfigMap, or network setup, so the process has not started. Empty application logs follow from that timing, because the main process does not exist yet and therefore has nothing to write.

</details>

Use the next command to test the prediction you just made, then match the message you find against the rows in the table that follows. A useful pause is one you can check against a concrete status line before you change the workload.

```bash
# Always check Events first
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <pod> | grep -A 15 Events
```

The table below preserves the original preparation-failure map, but the important habit is to read the message as a component clue. `ErrImagePull` and `ImagePullBackOff` point toward the registry and image reference, while `MountVolume.SetUp failed` points toward storage or projected configuration. Neither pull status names the cause by itself: a wrong tag, missing credentials, an unreachable registry and a rate limit all produce them, and the `Failed` Event text tells them apart. A missing ConfigMap or Secret is not an application bug yet; it is Kubernetes refusing to start the container because the declared dependency does not exist.

| Message or waiting reason | Cause | Solution |
|---------|-------|----------|
| `Pulling image` (no progress) | Slow or large image, slow registry | Wait, or use a smaller image |
| `ErrImagePull`, then `ImagePullBackOff` | Pull failed: bad name or tag, auth, reachability, rate limit | Read the `Failed` Event text, then fix the image reference or pull Secret |
| `InvalidImageName` | Image reference cannot be parsed | Fix the image string in the owning template |
| `FailedMount` / `MountVolume.SetUp failed` | Volume source missing or not mountable | Check the PVC, ConfigMap or Secret it names |
| `configmap "<name>" not found` | Missing ConfigMap that the Pod requires (not marked `optional: true`) | Create the ConfigMap in the Pod's namespace |
| `secret "<name>" not found` | Missing Secret that the Pod requires (not marked `optional: true`) | Create the Secret in the Pod's namespace |
| `CreateContainerConfigError` | The kubelet could not build the container's configuration: for example a required env source (ConfigMap, Secret or key) is missing, or `runAsNonRoot` is set and the image runs as root | Read the waiting message and Events, then fix what they name |
| `network not ready` | CNI issues | Check CNI pods |

The next commands verify the dependency named by the Event instead of guessing. Namespaces matter here: a ConfigMap or Secret with the same name in another namespace is invisible to the Pod. In the exam, this detail often separates a quick fix from a long detour, because `kubectl get configmap <name>` without `-n` may query the wrong namespace and create a false negative.

```bash
# Check image pull issues
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get events --field-selector involvedObject.name=<pod>

# Check if ConfigMap/Secret exists
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get configmap <name>
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get secret <name>

# Check PVC status
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pvc
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pvc <name>
```

## Diagnosing CrashLoopBackOff and Exit Evidence

`CrashLoopBackOff` is not the root cause; it is Kubernetes protecting the node and registry from a container that repeatedly exits. The kubelet starts the container, observes the process terminate, waits with exponential backoff, and tries again while the Pod remains under the owning controller. Your job is to find the last terminated state and the previous logs before the next restart erases the most useful context from the current process view.

A useful mental model is to separate "Kubernetes could not start the process" from "Kubernetes started the process and the process did not stay alive." `ImagePullBackOff`, missing volumes, and missing required Secrets usually sit in the first category. `CrashLoopBackOff` usually sits in the second category, though probes can blur the line by killing a process Kubernetes already started. That distinction tells you whether to inspect dependency Events or process evidence first.

The protected cycle diagram is worth reading slowly. After the first exit the kubelet restarts the container at once and starts a back-off record for it. From the second exit on it waits before each restart: 10 seconds by default, doubling after each further exit, capped at 300 seconds (five minutes). After a container runs for ten minutes without problems, the kubelet resets the restart backoff, which is why a newly fixed configuration may still appear delayed if the Pod has been failing for a long time.

```text
┌──────────────────────────────────────────────────────────────┐
│                   CRASHLOOPBACKOFF CYCLE                      │
│                                                               │
│   Container Start ──▶ Container Crash ──▶ Wait ──┐           │
│         ▲                                         │           │
│         └─────────────────────────────────────────┘           │
│                                                               │
│   Default delay before each restart:                          │
│   1st exit: restart at once                                   │
│   2nd exit: wait 10s                                          │
│   3rd exit: wait 20s                                          │
│   4th exit: wait 40s                                          │
│   5th exit: wait 80s                                          │
│   6th exit: wait 160s                                         │
│   7th+ exit: wait 300s (default cap; a node may set less)     │
│                                                               │
│   After 10 minutes of running successfully, timer resets     │
└──────────────────────────────────────────────────────────────┘
```

Two node-level settings can change those numbers, so read them as defaults, not constants. A kubelet configuration can lower the cap with `crashLoopBackOff.maxContainerRestartPeriod`, between `1s` and `300s`; that setting is beta and on by default since Kubernetes 1.35, and if it is below 10 seconds every delay equals it. The reset window follows the cap: the kubelet treats a container as stable once it has run for twice the cap, which is the ten minutes above only when the cap is the default 300 seconds. The alpha `ReduceDefaultCrashLoopBackOffDecay` feature gate, still off by default in 1.37, would change the defaults to a 1-second start and a 60-second cap. Different nodes can therefore show different delays for the same crashing image. <!-- exam-version-literal: historical 1.35 1.37 -->

Restart behaviour is no longer only a Pod-level choice. With container restart rules, beta and on by default since Kubernetes 1.35, an app container or a regular init container can set its own `restartPolicy` (`Always`, `OnFailure` or `Never`), and a container with its own policy can add `restartPolicyRules`. Each rule matches the exit code with the operator `In` or `NotIn` against a list of values, so a `NotIn` rule matches every code it does not list. The kubelet applies the first rule that matches; when none matches, the container's own `restartPolicy` decides, and only a container without one follows the Pod's `restartPolicy`. From 1.36 a rule can also use the beta `RestartAllContainers` action, which restarts the whole Pod in place, init containers included, while it keeps its UID and IP address. Any container with a rule can trigger it, including a native sidecar, and during the restart the Pod carries an `AllContainersRestarting` condition set to `True`. The current Kubernetes documentation page still calls this condition `PodRestartInPlace`, whereas the Kubernetes API (since 1.35, including 1.36 and 1.37) and kubelet use [`AllContainersRestarting`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go#L3768-L3769). When a container stays `Terminated` instead of entering `CrashLoopBackOff`, restarts differently from the Pod's `restartPolicy`, or restarts together with every other container, read the restart settings of every app and init container before you look for a fault elsewhere. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->

```bash
# Show the Pod-level policy, then each init and app container's own policy and rules
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{.spec.restartPolicy}{"\n"}{range .spec.initContainers[*]}init {.name}{"\t"}{.restartPolicy}{"\t"}{.restartPolicyRules}{"\n"}{end}{range .spec.containers[*]}app {.name}{"\t"}{.restartPolicy}{"\t"}{.restartPolicyRules}{"\n"}{end}'

# Shows True while a RestartAllContainers restart is in progress
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{.status.conditions[?(@.type=="AllContainersRestarting")].status}'
```

The practical sequence is status, Events, current state, previous logs, and exit code. Status tells you whether a restart loop exists. Events often show probe kills, OOM kills, and image or mount messages. Current state tells you whether the container is waiting, running, or terminated now. Previous logs and `lastState` tell you what happened to the last process instance, which is usually the one that contains the real failure.

The order matters because each command answers a narrower question than the one before it. `kubectl get pod` tells you that a restart loop exists, but it does not prove why. `kubectl describe pod` tells you whether Kubernetes observed OOM, probe, or scheduling evidence. Previous logs tell you whether the application reported its own reason before exiting. Exit code then helps classify that reason without replacing the logs. Skipping directly to the last command produces brittle conclusions.

**Pause and predict:** if a Pod has restarted many times but currently shows `Running`, where would you look for the failure that caused the earlier restart?

<details>
<summary>Check your prediction</summary>

The failure is in previous logs and in `lastState.terminated`. The current process view can show only the newest instance, so the earlier exit is not what that view is displaying. Pass `-c` when the Pod has multiple containers so the command reads the container that actually exited.

</details>

Keep the place you named in mind while you read the five-step sequence that follows this pause. Work through that sequence in order before you decide which repair to attempt, and treat each step as evidence rather than as the fix itself.

```bash
# Step 1: Check pod status and restart count
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod>
# Look at RESTARTS column

# Step 2: Check events
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <pod> | grep -A 10 Events

# Step 3: Check current container state
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <pod> | grep -A 10 "State:"

# Step 4: Check PREVIOUS container logs (crucial!)
# For multi-container pods, identify the failing container and specify it with -c
# kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{range .status.containerStatuses[*]}{.name}{"\t"}{.restartCount}{"\n"}{end}'
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> logs <pod> -c <container> --previous

# Step 5: Check exit code
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'
```

Exit codes are compact evidence, not proof. The values in the table are common shell and runtime conventions: a process can exit with any code, so a script that runs `exit 137` looks exactly like a SIGKILL. Read the code together with the termination `reason`, the `signal` field when the runtime reports one, the previous logs and the Events. Code `1` usually means the application chose to exit with a generic error, so logs and configuration become important. Code `127` usually means a shell could not find a command; an entrypoint that does not exist in the image can instead fail before any process runs, which the kubelet reports as `RunContainerError` with the runtime's message. Code `137` usually means SIGKILL, which may be an OOM kill or another forced termination, so you must check the termination reason rather than assuming every `137` is a memory leak.

| Exit Code | Usual signal | Conventional meaning | Common Cause |
|-----------|--------|---------|--------------|
| 0 | - | Success | Normal exit; under `restartPolicy: Always` the kubelet still restarts it, so repeated clean exits also end in CrashLoopBackOff |
| 1 | - | Application error | App logic error, missing config |
| 2 | - | Misuse of shell builtin | Script error |
| 126 | - | Command not executable | Permission issue |
| 127 | - | Command not found | Wrong entrypoint/command |
| 128+N | Signal N | Killed by signal | Fatal error raised by OS |
| 137 | SIGKILL (9) | Force killed | OOMKilled (check `reason`), a stop that outlasted its grace period, or `kill -9` |
| 139 | SIGSEGV (11) | Segmentation fault | Application bug |
| 143 | SIGTERM (15) | Terminated by the stop signal | Normal shutdown, or a liveness- or startup-probe restart that the process handled. SIGTERM is the default stop signal of containerd and CRI-O; an image's `STOPSIGNAL` can change it |
| 255 | - | Unknown/Custom error | Application specific fatal error |

OOMKilled is especially easy to misread because the visible symptom may look like an application crash. Kubernetes enforces the container memory limit through the node's container runtime and kernel memory controls; when the process exceeds that limit, it can be killed even if the node still has memory available. The fix might be increasing the limit, lowering the application baseline, changing startup behavior, or splitting a heavy workload from the request-serving container.

The budget that ran out is not always the container's own limit. With Pod-level resources, beta and on by default since Kubernetes 1.34 (**Kubernetes 1.38 difference:** [Stable](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476); an exam cluster on 1.37 still runs the beta), `spec.resources.limits.memory` caps all of a Pod's containers together, and a container without its own memory limit gets the Pod-level limit. Raising one container's limit then leaves the Pod-level cap unchanged. The node can also run out of memory as a whole before the kubelet can evict anything; the kernel OOM killer then picks processes by an `oom_score_adj` that follows each Pod's QoS class. So read the container's limit, the Pod-level limit and the node's memory state before you decide which budget the termination reason points to. <!-- exam-version-literal: historical 1.34 1.37 1.38 -->

The CKA exam usually rewards the direct correction, but production work requires one more question: why was this limit wrong for this workload? A startup spike may call for a higher limit or smaller preload. A true leak may require rollback or code repair. A batch task placed in a request-serving Deployment may need a Job or separate worker. The Kubernetes symptom tells you the enforcement event; it does not automatically choose the long-term capacity design.

Use Bash and `jq` for a running practice Pod with metrics and an OOMKilled last termination for the chosen container. Set `kubeconfig`, `context`, `namespace`, `pod` and `container`. From your own Deployment's creation record, enter its name and UID when prompted. Confirm that the Pod budget allows 512Mi. Follow the Pod’s controlling ReplicaSet to that Deployment. The [conditional patch](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/#updates-to-existing-resources) raises only that container from 256Mi to 512Mi and stops on a stale read. Recheck the diagnosis before retrying.

```bash
( set -o pipefail
target=(kubectl --kubeconfig "${kubeconfig:?}" --context "${context:?}" -n "${namespace:?}")
# Check for OOMKilled status
read -r -p 'Practice Deployment name and UID: ' name expected </dev/tty && [[ -n $name && -n $expected ]] &&
"${target[@]}" describe pod "${pod:?}" | grep -i oom &&

# Check memory limits: Pod-level first, then each container's own
"${target[@]}" get pod "$pod" -o jsonpath='pod {.spec.resources.limits.memory}{"\n"}{range .spec.containers[*]}{.name} {.resources.limits.memory}{"\n"}{end}' &&

# Check actual memory usage (if pod is running)
"${target[@]}" top pod "$pod" &&

# Fix: Increase memory limit
owner() { jq -er --arg kind "$1" '.metadata.ownerReferences[] | select(.controller and .kind == $kind) | [.name,.uid] | @tsv'; } &&
p=$("${target[@]}" get pod "$pod" -o json) && ref=$(owner ReplicaSet <<< "$p") &&
jq -e --arg c "${container:?}" 'any(.status.containerStatuses[]; .name==$c and .lastState.terminated.reason=="OOMKilled")' <<< "$p" &&
rs=$("${target[@]}" get rs "${ref%%$'\t'*}" -o json) &&
rs_id=$(jq -er .metadata.uid <<< "$rs") && [[ -n $rs_id && $rs_id == "${ref#*$'\t'}" ]] &&
dep=$(owner Deployment <<< "$rs") && [[ $dep == "$name"$'\t'"$expected" ]] &&
d=$("${target[@]}" get deployment "$name" -o json) &&
patch=$(jq -e --arg c "${container:?}" --arg id "$expected" '
  select(.metadata.uid==$id and (.metadata.resourceVersion|length>0)) |
  select(any(.spec.template.spec.containers[]; .name==$c and .resources.limits.memory=="256Mi")) |
  {metadata:{uid:$id,resourceVersion:.metadata.resourceVersion},
   spec:{template:{spec:{containers:[{name:$c,resources:{limits:{memory:"512Mi"}}}]}}}}' <<< "$d") &&
"${target[@]}" patch deployment "$name" --type=strategic -p "$patch"
)
```

For a Pod that a controller owns, the template is the durable fix: a patched Pod is replaced from the old template on its next recreation. A running Pod can also be resized in place through its `resize` subresource (`kubectl patch pod <pod> --subresource resize ...`): stable since Kubernetes 1.35 for container resources, beta and on by default since 1.36 for Pod-level resources (**Kubernetes 1.38 difference:** [Stable](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474)), and stable in 1.37 for init containers. A resize cannot change the Pod's QoS class, so a Guaranteed Pod needs its memory request and limit raised together. <!-- exam-version-literal: historical 1.35 1.36 1.37 1.38 -->

The most useful CrashLoop diagnosis combines three views: what the process logged, why Kubernetes says it terminated, and what the Pod spec asked Kubernetes to run. If the logs say a file is missing and the spec mounts that file from a ConfigMap key, you have a configuration dependency failure. If the exit code says command not found and the spec overrides `command`, you probably replaced the image entrypoint incorrectly.

| Symptom | Diagnosis | Fix |
|---------|-----------|-----|
| Exit code 1 | App error | Check logs, fix application |
| Exit code 127 | Command not found | Fix `command` or `args` in spec |
| Exit code 137 + OOMKilled | Memory exceeded | Increase memory limit |
| Exit code 137 no OOM | Killed externally | Check liveness probe |
| Container exits immediately | No foreground process | Add `sleep infinity` or fix command |
| Logs show "file not found" | Missing ConfigMap/Secret | Verify mounts exist |
| Logs show "permission denied" | Security context | Fix runAsUser or fsGroup |

Multi-container Pods add one more layer: the failing container may not be the first container in the spec. Sidecars, init containers, and helper containers all have separate logs and restart counts. Before you run `kubectl logs`, list the container statuses and choose the container whose restart count or waiting reason matches the symptom. This avoids the misleading experience of reading healthy sidecar logs while the app container is failing beside it.

Two kubectl 1.36 changes help here. If the name you pass to `-c` does not exist in the Pod, `kubectl logs` and `kubectl exec` now list the container names you could use. And `kubectl logs -f` on a Pod in `ContainerCreating` or `PodInitializing` now waits for the container to start instead of failing at once. It waits only as long as `--pod-running-timeout`, 20 seconds by default, so a slow image pull or a longer repair can still end the command before the new process prints anything; raise the timeout or run the command again. <!-- exam-version-literal: historical 1.36 -->

## Fixing Image and Registry Failures

Image pull failures happen before the application process exists, so they leave evidence in Events rather than in application logs. Kubernetes first reports the failed pull, commonly as `ErrImagePull`, and then shows `ImagePullBackOff` while the kubelet waits before it tries again. One failed pull is enough for that second status, and each further failure lengthens the wait, up to a compiled-in limit of 300 seconds. The same status can come from a typoed tag, a private registry without credentials, a registry outage, or a rate limit, so the Event message is more important than the short Pod status.

This is also why deleting the Pod is rarely the first useful action. If the owning template still contains the same bad image reference or missing pull Secret, a new Pod repeats the same failure and may even reset the evidence you were about to read. Fix the reference, credentials, or registry path on the controller template, then let the controller create a new Pod from corrected desired state. The controller is the source of recurrence, so it is usually the source of repair.

```text
┌──────────────────────────────────────────────────────────────┐
│                  IMAGE PULL ERROR FLOW                        │
│                                                               │
│   Attempt Pull ──▶ ErrImagePull ──▶ ImagePullBackOff         │
│        │              │                    │                  │
│        │              │                    │                  │
│   (Success)      (Failed pull)      (Waiting to retry)       │
│                                                               │
│   ErrImagePull causes:                                        │
│   • Image doesn't exist                                       │
│   • Registry unreachable                                      │
│   • Authentication failed                                     │
│   • Rate limited (Docker Hub)                                │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Start with the exact error text from the pull attempt. `manifest unknown` means the repository or tag cannot be found. `unauthorized` means credentials are missing or invalid. Network timeouts point toward registry reachability, DNS, proxy, or node egress. `toomanyrequests` usually means the registry is rate limiting unauthenticated or high-volume pulls.

```bash
# Check events for specific error
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <pod> | grep -A 5 "Failed to pull"

# Common error messages:
# "manifest unknown" - Image tag doesn't exist
# "unauthorized" - Registry auth failed
# "timeout" - Registry unreachable
# "toomanyrequests" - Rate limited
```

For a wrong image name or tag, prefer updating the owning controller instead of editing the failed Pod. Standalone Pods are disposable in labs, but real workloads usually come from Deployments, StatefulSets, Jobs, or CronJobs. If you change only the created Pod, the controller may recreate the same failure from the original template.

Image names carry several pieces of meaning at once: registry host, repository path, image name, tag, and sometimes digest. A typo in any part can produce a pull failure that looks similar at the Pod-status level. Before changing a tag, read the full reference from the Pod or controller and compare it with the intended release artifact. In clusters using admission policies or image mirrors, also remember that the reference you wrote may be transformed or validated before kubelet pulls it.

```bash
# Check current image
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{.spec.containers[0].image}'

# Fix with set image
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> set image deployment/<name> <container>=<correct-image>

# Or edit directly
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> edit deployment <name>
```

Private registry failures require matching the Secret, namespace, ServiceAccount, and Pod template. A Docker registry Secret in the wrong namespace is invisible to the Pod. A Secret that exists but is not referenced through `imagePullSecrets` is also invisible during the pull. Patching the default ServiceAccount can be a good namespace-level fix in a lab, while production teams often make that choice explicitly through workload-specific ServiceAccounts.

A private image already cached on the node no longer rescues a Pod that lacks valid credentials, in the usual case. Since Kubernetes 1.35 the `KubeletEnsureSecretPulledImages` feature is beta and on by default. When the kubelet pulled an image with credentials and recorded that pull, it reuses the cached copy for another Pod only if that Pod presents credentials that pulled it before. Otherwise, with `imagePullPolicy: IfNotPresent` it pulls from the registry again, and with `imagePullPolicy: Never` it fails with `ErrImageNeverPull` without contacting the registry. The kubelet setting `imagePullCredentialsVerificationPolicy` decides which images are checked. Its default, `NeverVerifyPreloadedImages`, does not check images placed on the node outside the kubelet, and images already on a node when the feature was first enabled count as preloaded. So take the default policy, an image the kubelet pulled with one Deployment's pull Secret, and a node without registry credentials of its own: a second Deployment that uses that image with `IfNotPresent` but without the Secret now fails with a pull error, even though the image is cached. When a Pod names a pull Secret that the kubelet cannot read, for example one in another namespace, the Warning Event `FailedToRetrieveImagePullSecret` names the missing Secret. Since Kubernetes 1.37 the kubelet emits that Event only when an image pull has failed, so when you see it, it belongs to a real pull failure. <!-- exam-version-literal: historical 1.35 1.37 -->

```bash
# Create registry secret
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create secret docker-registry regcred \
  --docker-server=registry.example.com \
  --docker-username=user \
  --docker-password=your-registry-password-here \
  --docker-email=user@example.com

# Which pull Secrets do the ServiceAccount and the Deployment's template already name?
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get serviceaccount default -o jsonpath='{.imagePullSecrets[*].name}{"\n"}'
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get deployment <name> -o jsonpath='{.spec.template.spec.imagePullSecrets[*].name}{"\n"}'

# ServiceAccount already has a list: append, so its entries stay (without a list this fails and changes nothing)
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> patch serviceaccount default --type=json -p '[{"op":"add","path":"/imagePullSecrets/-","value":{"name":"regcred"}}]'

# ServiceAccount has no list yet: add imagePullSecrets with "- name: regcred" in the editor
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> edit serviceaccount default

# Or add to a specific deployment: this list merges by name, so entries in the template stay
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> patch deployment <name> -p '{"spec":{"template":{"spec":{"imagePullSecrets":[{"name":"regcred"}]}}}}'
```

Do not patch the ServiceAccount with `-p '{"imagePullSecrets":[{"name":"regcred"}]}'` when it already has a list: that form replaces the whole list, and new Pods lose the other pull Secrets. The Deployment patch has a different trap. A Pod gets the ServiceAccount's pull Secrets only when its own spec names none, so if the template named none before, also name every ServiceAccount pull Secret its images still need.

Rate limiting is different from a bad image reference because the same image may work for one node and fail for another depending on pull history and credentials. Authentication, internal registries, pre-pulled images, and alternative public registries are all valid mitigations, but the right choice depends on cluster policy. In an exam environment, the most likely fix is a corrected image reference or an existing pull secret, not a registry architecture redesign.

```bash
# Option 1: Use authenticated pulls
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create secret docker-registry dockerhub \
  --docker-server=https://index.docker.io/v1/ \
  --docker-username=<username> \
  --docker-password=<TOKEN>

# Option 2: Use alternative registry (e.g., quay.io, public.ecr.aws)
# nginx:latest -> public.ecr.aws/nginx/nginx:latest
```

## Debugging Configuration, Secrets, and Runtime Inputs

Configuration failures sit on the boundary between Kubernetes and the application. Kubernetes can detect missing ConfigMaps, missing Secrets, missing volume sources, and invalid references before the container starts. It cannot always detect a wrong key name, an unexpected value, or an application-specific environment variable requirement; those may appear only after the process begins and exits with an application error.

That boundary is the reason configuration problems can produce different visible states. A missing ConfigMap that a volume requires can leave the Pod stuck during container creation, while the same volume marked `optional: true` mounts empty and lets the container start, while a present ConfigMap with a missing application key can let the container start and crash. An optional key reference might allow startup with an empty or absent value, shifting the failure into application behavior. Good debugging asks whether Kubernetes rejected the dependency or the application rejected the data.

**Pause and predict:** what Pod status would you expect if a Pod references a Secret that does not exist in the namespace?

<details>
<summary>Check your prediction</summary>

The usual sign is a container-creation failure whose Events say the Secret could not be found, because kubelet cannot materialize the environment or mounted volume promised by the Pod spec. The STATUS column depends on how the Secret is consumed. A required env reference shows CreateContainerConfigError. A volume mount shows ContainerCreating with a FailedMount event. The Pod phase stays Pending either way.

</details>

Hold the status you expect while you read how declared inputs are checked in the same namespace. The commands that follow list those objects, and the paragraphs after them explain why two similar configuration mistakes can surface in different visible states.

The diagnosis begins by reading the Pod spec for declared inputs and then checking whether those objects exist in the same namespace. For mounted ConfigMaps and Secrets, the failure may appear as a volume setup error. For environment variables sourced through `valueFrom`, Kubernetes blocks startup with `CreateContainerConfigError` when a required reference cannot be resolved, and skips it when the reference is marked `optional: true`. The same waiting reason also covers settings that have nothing to do with ConfigMaps, such as `runAsNonRoot: true` on an image that runs as root, so read the waiting message and Events before you create anything. Since Kubernetes 1.37 the kubelet also recovers a corrupted `subPath` mount point (for example a stale NFS file handle) when it restarts the container, where earlier versions left the Pod stuck in `CreateContainerConfigError`. <!-- exam-version-literal: historical 1.37 -->

```bash
# Check what ConfigMaps/Secrets the pod needs
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o yaml | grep -A 5 "configMap\|secret"

# Verify they exist
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get configmap
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get secret

# Check specific one
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe configmap <name>
```

Creating the missing object can be a valid emergency fix when the desired data is known and safe to create. In a controlled exam lab, a literal key is often enough to prove you identified the dependency. In production, you should confirm ownership and data source before inventing values, because an application that starts with the wrong configuration may fail more quietly than one that refuses to start.

Secrets deserve special caution because their presence can satisfy Kubernetes while their contents remain wrong. A Secret named correctly but containing an old password, wrong key name, or value encoded from the wrong source may let the Pod start and fail against the external dependency. Kubernetes does not authenticate your database password while creating the Pod. It only projects bytes into the container, so application logs and dependency telemetry may still be needed after Kubernetes accepts the object.

```bash
# Create missing ConfigMap
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create configmap <name> --from-literal=key=value

# Create missing Secret
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create secret generic <name> --from-literal=password=your-password-here

# If you have the data file
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create configmap <name> --from-file=config.yaml
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create secret generic <name> --from-file=credentials.json
```

Wrong keys are subtler than missing objects. A ConfigMap named `app-settings` may exist and still lack the `REDIS_HOST` key that the container expects. If the application reads a mounted file path, logs might show `file not found`. If it reads an environment variable, logs might show a missing variable error and exit code `1`, which means Kubernetes successfully started the process but the application rejected its inputs.

```bash
# Check what keys exist in ConfigMap
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get configmap <name> -o yaml

# Check pod's expected keys
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o yaml | grep -A 10 configMapKeyRef

# Compare expected vs actual
```

Patching a ConfigMap changes the object, but it does not always update a running application immediately. The kubelet resolves environment variables when it creates a container, so a running process keeps its old values, while any new container gets the new ones: a restart of a crashing container inside the same Pod, a replacement Pod, or a rollout. Files from a ConfigMap volume are updated in place eventually, except for a `subPath` mount, which never receives updates. With the kubelet's default `configMapAndSecretChangeDetectionStrategy` of `Watch`, the kubelet learns of the change through a watch and rewrites the files on a later Pod sync, so the usual delay is up to the sync period (`syncFrequency`, one minute by default) plus the watch latency. Only a kubelet set to the `Cache` strategy adds a TTL cache on top of that. Many applications still read configuration only at startup. A good troubleshooting fix includes both correcting the data and ensuring the workload consumes the corrected data: wait for the next crash-restart or the projection, reload the application, or start a rollout to refresh healthy replicas.

```bash
# Add missing key to ConfigMap (other keys stay; an existing key with this name gets the new value)
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> patch configmap <name> -p '{"data":{"missing-key":"value"}}'

# Or edit the live object, which keeps every key you do not touch
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> edit configmap <name>
```

Do not pipe `kubectl create configmap ... --dry-run=client -o yaml` into `kubectl apply` with only the new keys: if the ConfigMap was made with `kubectl apply`, that deletes every previously applied key you did not list. Apply a manifest only when it holds the complete data.

Environment variable debugging is most useful after the container is running or briefly running. Compare the values inside the process environment with the values declared in the Pod template. If the Pod crashes too quickly for `exec`, use previous logs and the Pod spec instead. In multi-container Pods, remember that each container has its own environment and mounts.

```bash
# Check environment variables in running container
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> exec <pod> -c <container> -- env

# Check what's defined in spec
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{.spec.containers[0].env[*]}'

# Common issue: ConfigMap key name doesn't match env var name
# Check with:
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o yaml | grep -A 5 valueFrom
```

## Tracing Deployment Rollout Failures

A Deployment rollout failure is a controller-level symptom built from Pod-level causes. The Deployment controller creates a new ReplicaSet from the updated Pod template, scales it up, and waits for the new Pods to become available while preserving availability according to the rollout strategy. If the new Pods never become Ready, the rollout stalls even though the old ReplicaSet may keep serving traffic.

The Deployment controller is intentionally conservative because availability is part of the API contract. During a rolling update, it can keep old Pods running while trying to create new Pods, and this gives you room to diagnose without immediately taking the service completely offline. That same behavior can make failures look confusing: the Service still works for some users, the Deployment says progress is incomplete, and only the newest Pods show the actual broken template.

Stop and think: if `kubectl rollout status deployment/<name>` hangs, what object should you describe next to find the actual creation errors? The Deployment conditions are useful, but the newest ReplicaSet and its Pods usually contain the concrete image, mount, probe, scheduling, or crash evidence that explains why availability is not progressing.

The first pass is to read the Deployment, then its ReplicaSets, then the Pods owned by the newest ReplicaSet. Do not assume the Deployment itself has the root cause. It often reports a high-level condition such as `ProgressDeadlineExceeded`, while the Pod Events show the exact missing Secret, bad image tag, or failing readiness probe.

```bash
# Check deployment status
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get deployment <name>
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe deployment <name>

# Check ReplicaSets
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get rs -l app=<name>

# Check pods from new ReplicaSet
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pods -l app=<name>
```

The rollout-state diagram from the original module shows the default `RollingUpdate` strategy, which is what captures the operational risk. Under `Recreate` the controller removes the old Pods before it creates new ones, so a failed release leaves nothing serving, and even a rolling update can reduce old capacity by up to `maxUnavailable`. Check the strategy and the available replica count before you assume old Pods are still serving. A rolling update can be partially successful, with old Pods still carrying traffic while new Pods fail. That is a safer failure mode than replacing everything at once, but it can still leave you under capacity. Your decision is whether to fix forward quickly, rollback, or pause and investigate while the previous version remains available.

```text
┌──────────────────────────────────────────────────────────────┐
│            DEPLOYMENT ROLLOUT STATES (RollingUpdate)          │
│                                                               │
│   Progressing                 Stuck                           │
│   ┌──────────────┐           ┌──────────────┐                │
│   │ New RS       │           │ New RS       │                │
│   │ scaling up   │           │ pods failing │                │
│   └──────────────┘           └──────────────┘                │
│         │                          │                          │
│         ▼                          ▼                          │
│   ┌──────────────┐           ┌──────────────┐                │
│   │ Old RS       │           │ Old RS       │                │
│   │ scaling down │           │ still running│                │
│   └──────────────┘           └──────────────┘                │
│                                                               │
│   Rollout waits for new pods to become Ready                 │
│   If pods never Ready, rollout stalls                        │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Finding the newest ReplicaSet is a practical shortcut when labels are consistent. The command below sorts ReplicaSets by creation timestamp, describes the newest one, and then inspects failing Pods. In real clusters, label hygiene matters: if a selector is broad or inconsistent, the command may include more than the Deployment you intended, so always confirm names before making changes.

ReplicaSets are valuable because they preserve rollout history in object form. The old ReplicaSet represents the previous Pod template, and the new ReplicaSet represents the attempted template. Comparing their images, environment references, probes, and resource settings can reveal the exact change that introduced the failure. You do not need to diff every line during a timed task, but noticing that the new ReplicaSet alone contains a bad tag or new probe often shortens the investigation dramatically.

```bash
# Check deployment conditions
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe deployment <name> | grep -A 10 Conditions

# Check new ReplicaSet's pods
NEW_RS=$(kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get rs -l app=<name> --sort-by='.metadata.creationTimestamp' -o name | tail -1)
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe "$NEW_RS"

# Check why pods aren't ready
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pods -l app=<name> -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.phase}{"\tReady="}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}'
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <failing-pod>
```

Rollback is a service-restoration tool, not an admission of defeat. If the new revision is breaking capacity and the old revision is known good, `kubectl rollout undo` moves the Deployment back to the previous Pod template while preserving the controller's normal behavior. After service is stable, you can investigate the failed revision with less pressure and build a corrected forward fix.

```bash
# Check rollout history
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout history deployment/<name>

# Rollback to previous version
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout undo deployment/<name>

# Rollback to specific revision
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout undo deployment/<name> --to-revision=2

# Verify rollback
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout status deployment/<name>
```

Since kubectl 1.36, `rollout undo` warns when the Deployment carries the `kubectl.kubernetes.io/last-applied-configuration` annotation, which client-side `kubectl apply` writes. The warning says the rollback does not update that annotation and suggests applying your previous configuration file instead. It does not block the rollback. It matters afterwards when the failed revision itself came from `kubectl apply`: the live template is now the old revision, but the annotation and your manifest still describe the failed one, so the next `kubectl apply` of the unchanged file reintroduces the bad template. After such a rollback, correct the manifest and apply it, so the file, the annotation and the live object agree again. <!-- exam-version-literal: historical 1.36 -->

Fix-forward is appropriate when the root cause is obvious and safe to correct, such as a typoed image tag or a missing ConfigMap key. Rollback is better when the failure is ambiguous, customer-facing capacity is low, or the fix requires application code. Forced restarts and scale-down operations are powerful, but they can hide evidence and interrupt healthy Pods, so keep them as deliberate choices rather than reflexes.

```bash
# Option 1: Fix the issue and let rollout continue
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> set image deployment/<name> <container>=<fixed-image>

# Option 2: Rollback
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout undo deployment/<name>

# Option 3: Restart (a new rollout that replaces every Pod, same template otherwise)
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout restart deployment/<name>

# Option 4: Scale down then up (nuclear option: stops every Pod); note the current count first
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get deployment <name> -o jsonpath='{.spec.replicas}{"\n"}'
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> scale deployment/<name> --replicas=0
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> scale deployment/<name> --replicas=<previous-count>
```

## Readiness, Liveness, and Probe-Caused Failures

Probes are health contracts between Kubernetes and your container, and a wrong contract can create a failure that looks like an application bug. Liveness answers, "Should kubelet restart this container?" Readiness answers, "Should Services send traffic to this Pod?" Startup probes answer, "Should liveness wait while this slow-starting process becomes alive enough to evaluate?" Mixing these meanings is one of the fastest ways to create self-inflicted outages.

Health endpoints should be designed with their Kubernetes action in mind. A liveness endpoint should fail only when restarting the container is likely to improve the situation. A readiness endpoint can be stricter because its failure only takes the Pod out of normal Service traffic. A startup probe can be patient because its purpose is to give slow initialization a fair chance. When all three endpoints point to the same expensive dependency check, a dependency outage can trigger restarts instead of graceful traffic removal.

The preserved probe diagram shows the two most common probe consequences. A probe counts as failed only after `failureThreshold` consecutive failed attempts, 3 by default; single failed attempts appear as `Unhealthy` Events before that. A failed liveness or startup probe makes the kubelet stop the container, honouring its termination grace period, and the container's restart policy then decides whether it starts again, which can cause CrashLoopBackOff when the probe is too aggressive. A failed readiness probe sets the Pod's `Ready` condition to `False` without stopping anything. The Pod's EndpointSlice entries then report `ready: false`, so Services stop sending it normal traffic, although the address stays listed. That can make the application appear down even though the process is running and logs look healthy. A Service with `publishNotReadyAddresses: true` is the exception: it keeps publishing such endpoints as ready.

```text
┌──────────────────────────────────────────────────────────────┐
│                     PROBE TYPES                               │
│                                                               │
│   LIVENESS                      READINESS                     │
│   Is container alive?           Is container ready?           │
│                                                               │
│   Failure action:               Failure action:               │
│   STOP, then restart policy     NOT READY for Service         │
│                                                               │
│   Use for:                      Use for:                      │
│   • Deadlock detection          • Startup dependencies        │
│   • Hung processes              • Warming caches              │
│                                                               │
│   Bad liveness config          Bad readiness config           │
│      = crash loops                 = no traffic               │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Probe diagnosis starts with the configured path, port, command, timing, and Events. If Events show repeated liveness failures followed by restarts, the probe may be killing the container before the application is actually broken. Liveness failures with no restart yet can mean the failures have not reached `failureThreshold`, the stop is still inside its grace period, or the container's restart policy does not restart it. If readiness fails without restarts, traffic may be blocked because the readiness endpoint returns an error, the port is wrong, or the app depends on a backend that is not ready yet.

A container-local loopback request is supplementary evidence about its listener, not an equivalent kubelet probe. [Kubelet makes the HTTP probe request](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#define-a-liveness-http-request), and [HTTPGetAction defaults the connection host to the Pod IP](https://github.com/kubernetes/api/blob/v0.37.0/core/v1/types.go). Compare the actual configured host, scheme, resolved port, path, headers and timing with Events. A successful loopback request does not prove kubelet-to-Pod reachability or reproduce those settings.

A bounded inspection recorded on a Kubernetes 1.35 arm64 fixture, before this lesson's Kubernetes 1.37 update and not repeated for it, examined `nginx:1.25`, pulled as `docker.io/library/nginx@sha256:a484819eb60211f5299034ac80f6a681b06f89e65866ce91f356ed7c72af059c`. It found `sh`, `cat` and `curl` on PATH, but no `wget`. Curl returned HTTP 200 from that image's default listener at `127.0.0.1:80/`. The tool inventory belongs to the image digest, not to the cluster version, but this is not a universal nginx tool inventory or proof of a configured probe. <!-- exam-version-literal: historical 1.35 1.37 --> Confirm tools in the actual selected image; use its configured port and path below, with the path's leading `/`. The file read applies only when that file is relevant to the configured check; no `/tmp/healthy` file is assumed.

```bash
# Is the Pod's address marked ready in its Service's EndpointSlices?
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get endpointslices -l kubernetes.io/service-name=<service> -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name}{"\tready="}{.conditions.ready}{"\n"}{end}'

# Check probe configuration
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o yaml | grep -A 10 "livenessProbe\|readinessProbe"

# Check for probe failures in events
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <pod> | grep -i "unhealthy\|probe"

# Supplementary local checks; require tools in the selected container
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> exec <pod> -c <container> -- curl -sf "<scheme>://127.0.0.1:<port><path>"
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> exec <pod> -c <container> -- cat <configured-file-path>
```

Probe timing is where many otherwise correct configurations fail. A Java service, database migration, cache warmup, or model-loading application may need time before it can answer `/health`. If liveness begins too early, its failures can reach `failureThreshold` during normal startup, so the kubelet stops the container before it ever reaches readiness, and the restart policy starts the same cycle again. A startup probe or a longer initial delay allows slow startup without weakening the long-term liveness contract.

| Issue | Symptom | Fix |
|-------|---------|-----|
| Wrong port | Probe fails, container works | Fix port in probe spec |
| Wrong path | 404 errors in events | Fix httpGet path |
| Too aggressive | Containers keep restarting | Increase timeoutSeconds, periodSeconds |
| Missing initialDelaySeconds | Fails during startup | Add initialDelaySeconds |
| App slow to start | CrashLoop at startup | Use startupProbe |

The YAML below keeps the original liveness timing example, and the numbers are intentionally readable rather than universal. The right timing depends on startup distribution, endpoint cost, and failure tolerance. Use `startupProbe` when startup is slow, use readiness for dependency and warmup gates, and reserve liveness for conditions where restart is genuinely the safest recovery action.

```yaml
livenessProbe:
  httpGet:
    path: /health
    port: 8080
  initialDelaySeconds: 30   # Wait 30s before first probe
  periodSeconds: 10         # Probe every 10s
  timeoutSeconds: 5         # Timeout after 5s
  failureThreshold: 3       # Restart after 3 failures
```

Which approach would you choose here and why: a service takes thirty seconds to load data before it can answer health checks, but after startup it can deadlock under a rare bug. A strong answer uses a startup probe to protect the normal startup window, a readiness probe to keep traffic away until the service is actually ready, and a liveness probe that detects the deadlock only after startup has completed.

## Patterns & Anti-Patterns

Good application troubleshooting patterns reduce the number of moving parts you inspect at once. You start with the lifecycle checkpoint, then pick the evidence source that matches that checkpoint, then make the smallest correction at the owning object. This is slower than guessing for the first few minutes, but it is much faster across a real incident because each observation either confirms or eliminates a class of causes.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Phase-first triage | A Pod is not healthy and the cause is unclear | Pod phase narrows the responsible component before you inspect logs or YAML | Teach the whole team the same phase-to-evidence map so handoffs are consistent |
| Previous-log capture | Restart count is greater than zero | The previous process instance usually contains the crash message | Centralized logging is helpful, but `kubectl logs --previous` remains a fast local check |
| Controller-first repair | A failed Pod belongs to a Deployment or other controller | Editing the controller template prevents the same bad Pod from being recreated | Use rollout history and GitOps records to keep emergency fixes auditable |
| Probe separation | A service has distinct alive, ready, and startup states | Each probe type has a different Kubernetes action and should test a different promise | Standardize endpoint semantics across teams without forcing identical timing |

Anti-patterns usually come from treating a status as an answer rather than as a pointer. `CrashLoopBackOff` does not say whether the process crashed because of missing configuration, bad code, OOM, or an aggressive probe. `ImagePullBackOff` does not say whether the repository is private, typoed, unreachable, or rate limited. Reliable troubleshooting keeps asking what evidence would distinguish the likely causes.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Reading only current logs in a CrashLoop | The current process may be too new or empty, while the previous instance held the error | Use `kubectl logs --previous` and inspect `lastState.terminated` |
| Editing a failed Pod from a Deployment | The Deployment recreates the same bad template on the next reconciliation | Patch or edit the Deployment, then watch the rollout |
| Treating every `137` as a memory leak | SIGKILL can come from OOM or an external kill path | Check the termination reason and Events before changing limits |
| Using liveness as a readiness test | Kubernetes restarts containers that merely need more time or dependencies | Put traffic gating in readiness and slow-start protection in startup probes |

## Decision Framework

The decision framework below is a compact way to choose the next inspection point without memorizing every possible message. First ask whether the Pod was scheduled. Then ask whether kubelet prepared the container. Then ask whether the process started and terminated. Then ask whether the process is running but not receiving traffic. Each step changes the evidence source and the likely fix.

Use the framework as a loop rather than a one-time flowchart. After you make a fix, watch the workload move to the next checkpoint and be ready for the next failure to appear. A Pod can move from `ImagePullBackOff` to `CrashLoopBackOff` after you fix the tag, because pulling the image only reveals the next problem in the application process. That is not a failed fix; it is normal layered debugging in a system with several startup gates.

| Visible Symptom | First Evidence Source | Likely Root Cause Family | Safer First Action |
|-----------------|-----------------------|--------------------------|--------------------|
| `Pending` with no node (`PodScheduled` is `False`) | `kubectl describe pod` Events | Requests, taints, selectors, affinity, PVC binding | Inspect scheduler message before changing the workload |
| `ContainerCreating` | Pod Events and referenced objects | Image pull, volume mount, ConfigMap, Secret, CNI | Verify the named dependency in the same namespace |
| `ImagePullBackOff` | Failed pull Event text | Bad tag, auth, reachability, rate limit | Correct image or pull secret on the owning controller |
| `CrashLoopBackOff` | Previous logs and `lastState` | App error, command error, OOM, probe kill | Capture previous logs before deleting the Pod |
| Running but not Ready | Probe Events and endpoint state | Readiness path, port, dependency, warmup | Compare the configured readiness probe with its `Unhealthy` Events before changing the app |
| Deployment rollout stalled | Deployment, newest ReplicaSet, failing Pods | New template creates unhealthy Pods | Fix forward if obvious, rollback if capacity is at risk |

Use this framework during an exam by speaking the path to yourself: "phase, Events, state, logs, owning controller." That small script keeps you from skipping to an attractive command too early. In production, the same path helps you write a clear incident note because you can show what the system reported, what object owned the failing template, and why the chosen fix addressed the root cause.

## Did You Know?

- **CrashLoopBackOff has exponential backoff**: the first restart after an exit is immediate; after that the kubelet waits 10 seconds by default, then 20, then 40, doubling up to a 300-second cap. A node's kubelet configuration can set a lower cap, so delays can differ between nodes.
- **Init containers run before app containers**: if an init container fails, the main container never starts, so ordinary `kubectl logs <pod>` output can be empty until you select the init container explicitly.
- **Image pull failure statuses change over time**: a Pod can show `ErrImagePull` after an immediate pull failure and later show `ImagePullBackOff` as kubelet spaces out repeated attempts.
- **OOMKilled does not always mean a memory leak**: a container can exceed a limit during normal startup if its baseline memory requirement is higher than the configured limit.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Not checking `--previous` | The current container instance hides the crash message from the prior instance | Always inspect previous logs and `lastState.terminated` for CrashLoopBackOff |
| Ignoring init containers | The main container never starts, so its logs look empty and misleading | List init container statuses and read logs with `-c <init-container-name>` |
| Fixing symptoms instead of root cause | A visible status string feels like the answer, especially under time pressure | Use phase, Events, state, logs, and owning controller before editing |
| Using wrong resource units | CPU and memory units are easy to mistype, causing unexpected scheduling or OOM behavior | Use `m` for millicores and `Mi` or `Gi` for memory, then verify requests and limits |
| Making liveness probes too aggressive | Teams reuse readiness checks and accidentally restart slow-starting healthy containers | Add startup protection and tune delay, timeout, period, and failure threshold |
| Forgetting imagePullSecrets | Private images fail even though the Secret exists somewhere in the cluster | Put the Secret in the workload namespace and reference it from the Pod or ServiceAccount |
| Using `restartPolicy: Never` for Deployments | Run-once semantics are confused with long-running workload semantics | A Deployment's Pod template must use the Pod-level `restartPolicy: Always`; use Jobs for run-to-completion tasks. A container-level `restartPolicy` or `restartPolicyRules` changes only that container's effective behaviour, so read both levels |
| Overlooking namespace context | Commands query the default namespace and report objects missing incorrectly | Add `-n <namespace>` or set a deliberate namespace context before debugging |

## Quiz

<details>
<summary>Question 1: A new Deployment enters CrashLoopBackOff, the previous logs end with <code>Error: REDIS_HOST not set</code>, and the last exit code is <code>1</code>. What exactly failed, and where should you fix it?</summary>

The container process started successfully enough to run application code, then the application exited because a required runtime input was missing. Exit code `1` is generic, so the decisive evidence is the log message naming `REDIS_HOST`. Fix the Deployment template or the referenced ConfigMap or Secret so the environment variable exists, then restart or roll out the workload so the new container receives the corrected environment. This is not an image pull issue or a scheduler issue because the process reached application startup.
</details>

<details>
<summary>Question 2: A developer updates a Deployment image to <code>nginx:1.255</code>, and the Pod first shows <code>ErrImagePull</code> and later <code>ImagePullBackOff</code>. What should you inspect before changing anything?</summary>

Inspect the Pod Events for the exact failed pull message, because the short status does not distinguish a nonexistent tag from registry authentication, reachability, or rate limiting. If the Event says the manifest is unknown, fix the image tag on the Deployment with a valid nginx tag. If it says unauthorized, verify the image pull Secret and its namespace. The key is that no application logs exist yet, because the container image was never pulled and the process never started.
</details>

<details>
<summary>Question 3: A Pod remains Pending and Events say <code>0/3 nodes are available: 3 Insufficient memory</code>, but the nodes appear to have physical memory free. What is blocking scheduling?</summary>

The scheduler is evaluating allocatable capacity against declared memory requests, not casual free memory observed from the operating system. Existing Pods may have reserved enough memory through requests that no node has sufficient unallocated requested capacity for the new Pod. Reduce the pending Pod's request if it is too high, move or remove other workloads, or add capacity. Do not treat this as an OOMKilled problem because the container has not run yet.
</details>

<details>
<summary>Question 4: A Pod has been crashing for hours because an environment variable it reads from a ConfigMap (<code>configMapKeyRef</code>) had a wrong value. You correct the ConfigMap, and nothing restarts immediately. How long might Kubernetes wait, and what can you do if you need a faster retry?</summary>

The restart backoff may already be at its cap, 300 seconds by default or less if the node's kubelet configuration sets a lower `maxContainerRestartPeriod`, so kubelet might not start the container again until the next scheduled retry. When it does, the new container resolves its environment from the corrected ConfigMap, so the retry itself can pick up the fix. That delay protects the node from tight restart loops, but it can make a successful fix look ineffective for a short time. If an immediate retry is safe, delete the Pod and let the owning controller recreate it from the corrected template or dependency. Preserve logs first if you still need evidence from the failed instance.
</details>

<details>
<summary>Question 5: A Deployment creates a Pod, but the main container never starts and <code>kubectl logs &lt;pod&gt;</code> is empty. What hidden component should you investigate?</summary>

Investigate init containers first, because Kubernetes runs them sequentially before app containers. If an init container fails or hangs, the app container process is never launched, so ordinary app logs are empty by design. Describe the Pod to see init container state, then run `kubectl logs <pod> -c <init-container-name>` for the failing init container. Fixing the main container image or command would miss the actual gate.
</details>

<details>
<summary>Question 6: A rollout is stuck midway, old Pods still serve traffic, and the newest ReplicaSet has one Pod in CrashLoopBackOff. What is the fastest safe capacity restoration?</summary>

If the service is at risk and the old revision is known good, `kubectl rollout undo deployment/<name>` is the fastest safe restoration path. It returns the Deployment template to the previous revision and lets the Deployment controller scale healthy Pods normally. After capacity is stable, inspect the failed new ReplicaSet and Pod evidence to decide whether the next fix should be image, configuration, resource, or probe related. Fix-forward is reasonable only when the cause is obvious and the remaining capacity is acceptable.
</details>

<details>
<summary>Question 7: A Java service needs thirty seconds to warm caches, but liveness checks <code>/health</code> immediately and restarts the container repeatedly. Which probe design should replace that setup?</summary>

Use a startup probe to protect the warmup period, readiness to keep traffic away until the service can answer real requests, and liveness only after startup has completed. The current liveness probe is acting too early, so Kubernetes interrupts normal initialization and creates a CrashLoopBackOff. An `initialDelaySeconds` can help, but startup probes express the intent more clearly for slow-starting containers. Readiness alone would not restart the container, and liveness alone cannot distinguish warmup from a dead process.
</details>

<details>
<summary>Question 8: A Pod named <code>checkout</code> runs two containers — <code>app</code> and <code>log-shipper</code>. The Pod shows CrashLoopBackOff, <code>kubectl logs checkout</code> prints healthy sidecar startup lines, and <code>kubectl get pod checkout -o jsonpath='{range .status.containerStatuses[*]}{.name}{"\t"}{.restartCount}{"\n"}{end}'</code> shows <code>app</code> with restart count 4 and <code>log-shipper</code> with 0. What command finds the application crash message?</summary>

Identify the failing container first, then read its logs with `-c`. Run `kubectl describe pod checkout | grep -A5 "Last State"` to confirm which container owns the restarts, then `kubectl logs checkout -c app --previous` for the crash output. Without `-c app`, you may read the sidecar's healthy logs while the application container beside it keeps failing. If `--previous` returns no logs because the container exits instantly, rely on `describe` and the jsonpath exit code before retrying `--previous`.
</details>

<details>
<summary>Question 9: Deployment <code>api</code> runs a private image with <code>imagePullSecrets: [{name: regcred}]</code>. The kubelet pulled that image for <code>api</code> with <code>regcred</code>. A new Deployment <code>worker</code> in the same namespace uses the same image with <code>imagePullPolicy: IfNotPresent</code> and no pull Secret. Its Pods land on nodes that already hold the image and have no registry credentials of their own, yet they show <code>ErrImagePull</code> and the <code>Failed</code> Event says <code>unauthorized</code>. Why does the cached image not help, and what is the fix?</summary>

On a Kubernetes 1.37 cluster the kubelet's image pull credential verification (`KubeletEnsureSecretPulledImages`, beta and on by default since 1.35) checks credentials for images the kubelet pulled with credentials, even when the image is already on the node. Because `worker` offers no credentials that previously pulled the image, and the node has no registry credentials of its own, `IfNotPresent` makes the kubelet pull from the registry again, and the registry refuses the anonymous pull. With `imagePullPolicy: Never` the same Pods would fail with `ErrImageNeverPull` instead, without a registry call; an image preloaded outside the kubelet would not be checked under the default policy. Add `regcred` to the `worker` Pod template, which rolls out new Pods. If you append it to the pull Secret list of the ServiceAccount the Pods use instead, existing Pods keep their old spec, so delete the failing Pods and let their replacements pick it up. Deleting the failing Pods without either change only repeats the failure. <!-- exam-version-literal: historical 1.35 1.37 -->
</details>

## Hands-On Exercise: Application Failure Scenarios

Exercise scenario: diagnose three failing Pods in a fresh owned namespace and a failed Deployment rollout in a separate fresh namespace. For each, inspect Events and relevant state before choosing a repair. Run these deliberately broken workloads only on the dedicated kind cluster that Setup creates for this run.

The injected defects are disclosed in the manifests and scenario descriptions. This is guided evidence practice, not an unseen diagnosis test. Before opening an optional solution, record your hypothesis, the evidence you would seek, the change you propose, and the observation that would verify it. Compare your reasoning with the supplied solution, then record what your fixture actually reports. Example status strings and comments are expectations to check, not guaranteed screenshots or substitutes for output.

The crash and OOM comparisons create separately named corrected Pods and retain the original failed Pods until explicit cleanup. They do not repair those original Pods in place. Preserve both sides of the comparison; if capacity or another prerequisite is missing, report the unmet requirement instead of deleting evidence to make room.

### Setup

The lab runs on a dedicated kind cluster that you create for this run and delete at the end, so the scenarios and their cleanups touch only what this run created. You need Bash, `jq`, `kind` with a container engine it supports, such as a running Docker, and a `kubectl` client from 1.36, 1.37 or 1.38. kubectl is supported within one minor version of the API server, and the cluster runs Kubernetes 1.37 from the kind node image this lesson pins, `kindest/node:v1.37.0`. The image is pinned by its `@sha256` digest as well as its tag, because the kind v0.33.0 release notes, which publish that digest, say you must use the digest to guarantee an image built for that release. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

```bash
# Refuse a second Setup while an earlier run is still recorded in this shell
[[ -z ${CKA52_LAB_DIR:-} && -z ${_APP_LAB_NS+x} && -z ${_APP_LAB_RECEIPT+x} ]] ||
  { echo 'An earlier lab run is still recorded in this shell; remove it first.' >&2; false; } &&
  unset CKA52_LAB_CREATED CKA52_LAB_UID CKA52_LAB_DELETE_SENT APP_LAB_KUBECONFIG APP_LAB_CONTEXT APP_LAB_CLUSTER_UID \
    KUBEDOJO_LAB_KUBECONFIG KUBEDOJO_LAB_CONTEXT KUBEDOJO_LAB_NAMESPACE KUBEDOJO_LAB_NS_UID &&
  { CKA52_LAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $CKA52_LAB_DOCKER_ID ]] ||
    { echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
      unset CKA52_LAB_DOCKER_ID; false; }; } &&
  CKA52_LAB_DIR=$(mktemp -d /tmp/cka52-lab.XXXXXXXX) &&
  CKA52_LAB_CLUSTER=cka52-$(printf %s "${CKA52_LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
  printf '%s\n' "$CKA52_LAB_DOCKER_ID" > "$CKA52_LAB_DIR/docker-id" &&
  printf 'CKA52_LAB_DIR=%s\nCKA52_LAB_CLUSTER=%s\nCKA52_LAB_DOCKER_ID=%s\n' "$CKA52_LAB_DIR" "$CKA52_LAB_CLUSTER" "$CKA52_LAB_DOCKER_ID" &&
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CKA52_LAB_CLUSTER" --kubeconfig "$CKA52_LAB_DIR/kubeconfig" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
  CKA52_LAB_CREATED=$CKA52_LAB_CLUSTER &&
  CKA52_LAB_UID=$(kubectl --kubeconfig "$CKA52_LAB_DIR/kubeconfig" --cache-dir "$CKA52_LAB_DIR/cache" \
    --context "kind-$CKA52_LAB_CLUSTER" get namespace kube-system -o jsonpath='{.metadata.uid}') &&
  [[ $CKA52_LAB_UID =~ ^[0-9a-fA-F-]{36}$ ]] &&
  kubectl --kubeconfig "$CKA52_LAB_DIR/kubeconfig" --cache-dir "$CKA52_LAB_DIR/cache" --context "kind-$CKA52_LAB_CLUSTER" version -o json |
    jq -e '.serverVersion.major == "1" and .serverVersion.minor == "37"
      and .clientVersion.major == "1"
      and ((.clientVersion.minor | rtrimstr("+") | tonumber) as $m | $m >= 36 and $m <= 38)' >/dev/null &&
  APP_LAB_KUBECONFIG="$CKA52_LAB_DIR/kubeconfig" &&
  APP_LAB_CONTEXT="kind-$CKA52_LAB_CLUSTER" &&
  APP_LAB_CLUSTER_UID=$CKA52_LAB_UID &&
  KUBEDOJO_LAB_KUBECONFIG=$APP_LAB_KUBECONFIG &&
  KUBEDOJO_LAB_CONTEXT=$APP_LAB_CONTEXT &&
  KUBEDOJO_LAB_NAMESPACE=cka52-rollout &&
  printf 'Lab cluster ready: context %s, kube-system UID %s\n' "$APP_LAB_CONTEXT" "$APP_LAB_CLUSTER_UID"
```

The first line refuses to start while this shell still records an earlier run, either this block's directory or the helpers' namespace state, so a second Setup can never mix its values with a first run's. Remove the earlier run first. Before it makes the directory, the block records the ID of the Docker daemon that answered, and stops if Docker reports none, so the cluster removal at the end can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Keep the `CKA52_LAB_DIR=...`, `CKA52_LAB_CLUSTER=...` and `CKA52_LAB_DOCKER_ID=...` lines the block prints. `mktemp -d` creates a new, empty directory that only your user can read, with the template's trailing `X`s replaced by random letters and digits, for example `/tmp/cka52-lab.Ab3dE5fG`. `CKA52_LAB_CLUSTER` lowercases that suffix into a cluster name such as `cka52-ab3de5fg`, which matches kind's cluster-name rule (`^[a-z0-9.-]+$`), so each run gets its own name. `KIND_EXPERIMENTAL_PROVIDER=docker` makes kind use its Docker provider whatever your shell sets, and the cleanup uses the same provider. `--kubeconfig` makes kind write this cluster's credentials to a file inside the new directory, and every later command in the exercise passes that file explicitly. Every `kubectl` call also passes `--cache-dir` naming a `cache` directory beside that file, inside the run directory, so discovery and HTTP caches for this cluster never land in `~/.kube/cache`. Your own `KUBECONFIG`, its clusters and your own `kubectl` cache are left alone. kind names the context `kind-` followed by the cluster name. kind refuses a name that already has nodes, so `CKA52_LAB_CREATED`, which is set only after `kind create cluster` succeeds, is this run's proof that it created the cluster; `CKA52_LAB_UID` records the new cluster's `kube-system` UID right after that. The `jq` check stops the chain unless the server reports Kubernetes 1.37 and your client is 1.36, 1.37 or 1.38. The `&&` chain stops at the first command that fails, and the last line prints the context and UID only when every step succeeded. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Stop if any step fails, and run the block in "Remove the lab cluster" at the end of this exercise before you start again. That block deletes a cluster only when `CKA52_LAB_CREATED` names it and, when a UID was recorded, the cluster still has that `kube-system` UID. After a failed `kind create cluster`, `CKA52_LAB_CREATED` stays unset, so the block deletes nothing and removes this run's directory: check first that no cluster of this run survived. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: run the block and start again for a new name. For any other creation failure, including one you interrupted, check that `docker info --format '{{.ID}}'` still prints `$CKA52_LAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `CKA52_LAB_CREATED=$CKA52_LAB_CLUSTER` and then the block, which deletes it. If the listing succeeds and does not show the name, run the block. After a failed version check, the block deletes the cluster this run created; then start again with a client in the supported range.

Use this one terminal for the whole exercise. The block set the inputs both helper sets need: `APP_LAB_KUBECONFIG`, `APP_LAB_CONTEXT` and `APP_LAB_CLUSTER_UID` for Scenarios 1, 2 and 4, and `KUBEDOJO_LAB_KUBECONFIG`, `KUBEDOJO_LAB_CONTEXT` and `KUBEDOJO_LAB_NAMESPACE` for Scenario 3. It sets them only after every earlier step succeeded, and clears them first, so they never hold another run's values. It records the `kube-system` UID once, right after kind created the cluster; that recording is the trusted provisioning step. Do not fetch a current UID later and treat it as the expected identity. Keep the lab kubeconfig unchanged; identity alone does not prove disposability.

The helpers use [explicit kubectl targeting](https://kubernetes.io/docs/reference/kubectl/generated/kubectl/) to bind those fences to the lab cluster and a newly created namespace; they are not a sandbox for arbitrary commands or manifests. Keep the private creation receipt. Failed or interrupted creation preserves the candidate for fixture-owner reconciliation, never adoption by later lookup; here you are the fixture owner, and the cluster removal at the end reconciles everything this run created. Continue only after setup succeeds.

Scenario 3 retains its separate `KUBEDOJO_LAB_*` inputs, namespace and cleanup. Its reference to `app-debug-lab` describes the other scenarios' former fixed name; Scenarios 1/2/4 now use the unique `app-debug-…` namespace below. Run Scenario 3 in this same terminal; its variables do not overlap with the helpers'. Neither scenario cleanup handles the other's namespace, and the final cluster removal deletes both.

```bash
_app_lab_base() {
  command kubectl --kubeconfig="$_APP_LAB_CONFIG" --cache-dir="${_APP_LAB_CONFIG%/*}/cache" \
    --context="$_APP_LAB_CONTEXT" --namespace="${_APP_LAB_NS:-default}" --request-timeout=30s "$@"
}
_app_lab_identity() {
  local actual
  actual=$(_app_lab_base get namespace kube-system -o jsonpath='{.metadata.uid}' </dev/null) || return
  [[ -n "$_APP_LAB_CLUSTER_UID" && "$actual" == "$_APP_LAB_CLUSTER_UID" ]] || {
    echo 'Fixture identity mismatch; stop.' >&2; return 1;
  }
}
_app_lab_receipt() {
  (umask 077; declare -p _APP_LAB_CONFIG _APP_LAB_CONTEXT _APP_LAB_CLUSTER_UID _APP_LAB_NS _APP_LAB_UID _APP_LAB_DELETE_SENT) >> "$_APP_LAB_RECEIPT"
}
app_lab_setup() {
  [[ -z ${_APP_LAB_NS+x} && -z ${_APP_LAB_RECEIPT+x} ]] || {
    echo 'Existing candidate/receipt: reconcile it before another setup.' >&2; return 1;
  }
  [[ -n ${APP_LAB_KUBECONFIG:-} && -n ${APP_LAB_CONTEXT:-} && -n ${APP_LAB_CLUSTER_UID:-} ]] || {
    echo 'Supply all three independently verified fixture inputs.' >&2; return 1;
  }
  _APP_LAB_CONFIG=$APP_LAB_KUBECONFIG; _APP_LAB_CONTEXT=$APP_LAB_CONTEXT; _APP_LAB_CLUSTER_UID=$APP_LAB_CLUSTER_UID
  _app_lab_identity || return
  _APP_LAB_NS="app-debug-$(date +%s)-$RANDOM-$RANDOM"; _APP_LAB_UID=; _APP_LAB_DELETE_SENT=false
  _APP_LAB_RECEIPT="$PWD/$_APP_LAB_NS.receipt"
  (umask 077; set -o noclobber; : > "$_APP_LAB_RECEIPT") || return
  _app_lab_receipt || return
  printf 'Retain receipt: %s\n' "$_APP_LAB_RECEIPT"
  if ! _APP_LAB_UID=$(_app_lab_base create namespace "$_APP_LAB_NS" -o jsonpath='{.metadata.uid}'); then
    _APP_LAB_UID=; echo 'Creation uncertain: retain candidate; ask fixture owner to reconcile.' >&2; return 1
  fi
  [[ $_APP_LAB_UID =~ ^[0-9a-fA-F-]{36}$ ]] || {
    _APP_LAB_UID=; echo 'Missing creation UID: preserve candidate; do not adopt or delete it.' >&2; return 1;
  }
  _app_lab_receipt || return
  _APP_LAB_RECEIPT_OK=true
}
app_lab() {
  local arg actual
  [[ ${1:-} != delete ]] || { echo 'Use app_lab_cleanup for teardown.' >&2; return 1; }
  for arg in "$@"; do
    [[ $arg == -- ]] && break
    case "$arg" in
      -n*|-s*|-A*|--namespace*|--context*|--kubeconfig*|--cluster*|--user*|--server*|--all-namespaces*|--raw*|--as*|--token*|--client-*|--certificate-authority*|--insecure-skip-tls-verify*|--tls-server-name*|--request-timeout*)
        echo 'Target override refused.' >&2; return 1;;
    esac
  done
  [[ ${_APP_LAB_RECEIPT_OK:-} == true && -s ${_APP_LAB_RECEIPT:-} && -n ${_APP_LAB_NS:-} && ${_APP_LAB_UID:-} =~ ^[0-9a-fA-F-]{36}$ ]] || {
    echo 'No valid creation receipt; stop.' >&2; return 1;
  }
  _app_lab_identity || return
  actual=$(_app_lab_base get namespace "$_APP_LAB_NS" -o jsonpath='{.metadata.uid}' </dev/null) || return
  [[ "$actual" == "$_APP_LAB_UID" ]] || { echo 'Namespace identity mismatch; stop.' >&2; return 1; }
  _app_lab_base "$@"
}
app_lab_setup
```

### Scenario 1: CrashLoopBackOff

This Pod starts a BusyBox container, prints one line, and exits with code `1`. That makes it a clean example of a process-level failure rather than an image, scheduling, or volume problem. Your goal is to prove the exit code and then create a separate corrected Pod with a long-running command, retaining the failing Pod for comparison.

```bash
cat <<'EOF' | app_lab apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: crash-app
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'echo "Starting..."; exit 1']
EOF
```

**Task**: Find why it is crashing and what exit code it has.

Checkpoint: the command already discloses `exit 1`. Separate that configured cause from the termination and log evidence you observe. State why a long-running command addresses this example and what you expect from `crash-app-fixed`. Previous logs require a prior container instance; if they are not available yet, record that limit rather than claiming the expected output.

<details>
<summary>Solution</summary>

```bash
app_lab describe pod crash-app | grep -A5 "Last State"
app_lab get pod crash-app -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'
# Exit code 1 - the command explicitly exits with error

# If kubelet retained logs from the prior instance, follow up with:
app_lab logs crash-app --previous

# Create a corrected Pod; retain crash-app and its evidence.
cat <<'EOF' | app_lab create -f -
apiVersion: v1
kind: Pod
metadata:
  name: crash-app-fixed
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'echo "Starting..."; sleep 3600']
EOF
app_lab wait --for=condition=Ready pod/crash-app-fixed --timeout=90s
app_lab get pod crash-app crash-app-fixed
```

</details>

### Scenario 2: Missing ConfigMap

Before this scenario, record whether the crash comparison became Ready and whether the original Pod's exit evidence was retained. A Ready sample for the comparison is the check supplied here, not a long-term reliability measurement.

This Pod references a ConfigMap volume named `app-settings`, but the ConfigMap does not exist yet. The container image is valid, so image pull is not the likely cause. The evidence should appear in Events as a volume setup or missing ConfigMap problem, and the fix is to create the named object in the same namespace.

```bash
cat <<'EOF' | app_lab apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: config-app
spec:
  containers:
  - name: app
    image: nginx:1.25
    volumeMounts:
    - name: config
      mountPath: /etc/app
  volumes:
  - name: config
    configMap:
      name: app-settings
EOF
```

**Task**: Find why it is stuck in ContainerCreating and fix it.

Checkpoint: identify the ConfigMap name in the spec, then record the actual Pod state and any Event tying the failure to that missing object. Propose where to create it and how to verify recovery before comparing with the solution. If image pulling or another preparation step is still pending, report that observation; do not infer a missing-ConfigMap Event from the manifest alone.

<details>
<summary>Solution</summary>

```bash
# Diagnose
app_lab describe pod config-app | grep -A 5 Events
# "configmap "app-settings" not found"

# Fix
app_lab create configmap app-settings --from-literal=key=value

# Verify
app_lab wait --for=condition=Ready pod/config-app --timeout=90s
app_lab get pod config-app
```

</details>

### Scenario 3: Failed Deployment Rollout

Hypothetical scenario: a new image tag breaks a release. This controlled
exercise uses its own fresh namespace, separate from `app-debug-lab`, so you
can inspect a failed revision while the healthy revision remains available.

Prerequisites: the lab cluster from Setup, which set `KUBEDOJO_LAB_KUBECONFIG`
to its private kubeconfig, `KUBEDOJO_LAB_CONTEXT` to its context and
`KUBEDOJO_LAB_NAMESPACE` to a fresh namespace name. Every call passes that
kubeconfig and context explicitly. The setup block records the namespace UID
it created as `KUBEDOJO_LAB_NS_UID`, and every command outside the two
subshell blocks goes through `rollout_lab`, which refuses to run unless that
UID is recorded and the namespace still has it. The namespace is constrained to a DNS-1123 label
before any mutation. Context strings remain quoted command arguments and are
serialized with `jq --arg`, so arbitrary context text is never interpolated
into YAML.

```bash
rollout_lab() {
  local actual
  [[ -n ${KUBEDOJO_LAB_KUBECONFIG:-} && -n ${KUBEDOJO_LAB_CONTEXT:-} && -n ${KUBEDOJO_LAB_NAMESPACE:-} && ${KUBEDOJO_LAB_NS_UID:-} =~ ^[0-9a-fA-F-]{36}$ ]] || {
    echo 'Scenario 3 setup has not recorded its namespace in this shell; stop.' >&2; return 1;
  }
  actual=$(command kubectl --kubeconfig="$KUBEDOJO_LAB_KUBECONFIG" --cache-dir="${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" \
    --context="$KUBEDOJO_LAB_CONTEXT" get namespace "$KUBEDOJO_LAB_NAMESPACE" -o jsonpath='{.metadata.uid}' </dev/null) || return
  [[ "$actual" == "$KUBEDOJO_LAB_NS_UID" ]] || { echo 'Namespace identity mismatch; stop.' >&2; return 1; }
  command kubectl --kubeconfig="$KUBEDOJO_LAB_KUBECONFIG" --cache-dir="${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" \
    --context="$KUBEDOJO_LAB_CONTEXT" --namespace="$KUBEDOJO_LAB_NAMESPACE" "$@"
}
rollout_lab_must_fail() {  # usage: rollout_lab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
```

```bash
(
  set -euo pipefail
  : "${KUBEDOJO_LAB_KUBECONFIG:?Set by the lab Setup block}"
  : "${KUBEDOJO_LAB_CONTEXT:?Set a dedicated disposable context}"
  : "${KUBEDOJO_LAB_NAMESPACE:?Set a fresh namespace name}"
  if (( ${#KUBEDOJO_LAB_NAMESPACE} > 63 )) || [[ ! "$KUBEDOJO_LAB_NAMESPACE" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?$ ]]; then
    echo "Namespace must be a fresh DNS-1123 label (lowercase letters, digits, hyphens; max 63 characters)" >&2
    exit 1
  fi
  KUBEDOJO_LAB_OWNER=cka52-2337
  if existing_namespace=$(kubectl --kubeconfig "$KUBEDOJO_LAB_KUBECONFIG" --cache-dir "${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" --context "$KUBEDOJO_LAB_CONTEXT" get namespace "$KUBEDOJO_LAB_NAMESPACE" -o json --ignore-not-found); then
    if [ -n "$existing_namespace" ]; then
      echo "Refusing an existing namespace; choose a fresh lab namespace" >&2
      exit 1
    fi
  else
    status=$?
    echo "Namespace preflight failed; refusing to continue (kubectl status $status)" >&2
    exit "$status"
  fi
  jq -n \
    --arg name "$KUBEDOJO_LAB_NAMESPACE" \
    --arg owner "$KUBEDOJO_LAB_OWNER" \
    --arg context "$KUBEDOJO_LAB_CONTEXT" \
    '{apiVersion:"v1",kind:"Namespace",metadata:{name:$name,labels:{"kubedojo.io/lab-owner":$owner},annotations:{"kubedojo.io/lab-context":$context}}}' |
    kubectl --kubeconfig "$KUBEDOJO_LAB_KUBECONFIG" --cache-dir "${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" --context "$KUBEDOJO_LAB_CONTEXT" create -f -
  cat <<EOF | kubectl --kubeconfig "$KUBEDOJO_LAB_KUBECONFIG" --cache-dir "${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" --context "$KUBEDOJO_LAB_CONTEXT" apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: image-rollout
  namespace: $KUBEDOJO_LAB_NAMESPACE
spec:
  replicas: 2
  progressDeadlineSeconds: 30
  selector:
    matchLabels:
      app: image-rollout
  template:
    metadata:
      labels:
        app: image-rollout
    spec:
      containers:
      - name: app
        image: nginx:1.25
EOF
  kubectl --kubeconfig "$KUBEDOJO_LAB_KUBECONFIG" --cache-dir "${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" --context "$KUBEDOJO_LAB_CONTEXT" -n "$KUBEDOJO_LAB_NAMESPACE" rollout status deployment/image-rollout --timeout=90s
) &&
  KUBEDOJO_LAB_NS_UID=$(kubectl --kubeconfig "$KUBEDOJO_LAB_KUBECONFIG" --cache-dir "${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" --context "$KUBEDOJO_LAB_CONTEXT" \
    get namespace "$KUBEDOJO_LAB_NAMESPACE" -o jsonpath='{.metadata.uid}') &&
  printf 'Scenario 3 namespace %s, UID %s\n' "$KUBEDOJO_LAB_NAMESPACE" "$KUBEDOJO_LAB_NS_UID"
```

If this block fails after it created the namespace, for example because the
rollout timed out, the UID is not recorded: run the Scenario 3 cleanup below,
then this block again.

Record the successful baseline:

```bash
rollout_lab get deployment image-rollout
rollout_lab get pods -l app=image-rollout
```

Before the change, predict what will happen to the two ready Pods if the new
image cannot be pulled. Induce failure without deleting the healthy revision:

```bash
rollout_lab set image deployment/image-rollout app=nginx:tag-does-not-exist
rollout_lab_must_fail 'exceeded its progress deadline' rollout_lab rollout status deployment/image-rollout --timeout=45s
```

A progress-deadline error or command timeout prompts inspection; a non-zero
status alone is not proof. The expected failure runs through `rollout_lab_must_fail`, which requires `exceeded its progress deadline`, so a failed
rollout is the normal path and does not end a shell that has `errexit` set; an
`UNEXPECTED:` line means the rollout completed although it should not have, so
stop and explain it. Inspect
Deployment conditions, ReplicaSets/Pods, and namespaced Events before repair:

```bash
rollout_lab get deployment image-rollout
rollout_lab describe deployment image-rollout
rollout_lab get pods -l app=image-rollout -o wide
rollout_lab get events --sort-by=.lastTimestamp
```

Accept only actual output tying the new ReplicaSet/Pod to the bad image and an
image-pull failure such as `ErrImagePull`/`ImagePullBackOff`. Stop on API,
authentication, context, or registry-access errors.

Choose the object you would repair and explain why deleting a failing Pod
would not correct its controller's image template.

<details>
<summary>Check your repair: roll back the Deployment</summary>

Repair the owning Deployment and verify readiness:

```bash
rollout_lab rollout undo deployment/image-rollout
rollout_lab rollout status deployment/image-rollout --timeout=90s
rollout_lab get deployment image-rollout
rollout_lab get pods -l app=image-rollout
```

Success requires 2 ready baseline replicas, observed failed-image evidence,
then 2 ready replicas after rollback. Record actual output; do not prescribe
Event wording. In the validation run below, the two old Pods stayed ready while the new
ReplicaSet could not pull its image; rollback restored the old template.

With kubectl 1.36 or newer, expect `rollout undo` to print a warning first:
the baseline Deployment was created with `kubectl apply`, so it carries the
`kubectl.kubernetes.io/last-applied-configuration` annotation, which the
rollback does not update. The warning does not stop the rollback. Here the
annotation still holds the healthy `nginx:1.25` template, because the bad
image came from `kubectl set image`, not from the applied manifest. <!-- exam-version-literal: historical 1.36 -->

</details>

Cleanup must be independently runnable after interruption, use the same
explicit kubeconfig and context, and avoid resetting the user's global
context. It reads the namespace's UID, owner label and context annotation in
one request, checks them, and sends a DELETE with that UID as a precondition,
so it can delete only the namespace it checked:

```bash
(
  set -euo pipefail
  : "${KUBEDOJO_LAB_KUBECONFIG:?Set by the lab Setup block}"
  : "${KUBEDOJO_LAB_CONTEXT:?Set the dedicated disposable context}"
  : "${KUBEDOJO_LAB_NAMESPACE:?Set the lab namespace}"
  if (( ${#KUBEDOJO_LAB_NAMESPACE} > 63 )) || [[ ! "$KUBEDOJO_LAB_NAMESPACE" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?$ ]]; then
    echo "Namespace must be the DNS-1123 label used by this lab" >&2
    exit 1
  fi
  KUBEDOJO_LAB_OWNER=cka52-2337
  lab_kubectl() { kubectl --kubeconfig "$KUBEDOJO_LAB_KUBECONFIG" --cache-dir "${KUBEDOJO_LAB_KUBECONFIG%/*}/cache" --context "$KUBEDOJO_LAB_CONTEXT" "$@"; }
  if namespace_record=$(lab_kubectl get namespace "$KUBEDOJO_LAB_NAMESPACE" --ignore-not-found -o jsonpath="{.metadata.uid}{\"|\"}{.metadata.labels['kubedojo\.io/lab-owner']}{\"|\"}{.metadata.annotations['kubedojo\.io/lab-context']}"); then :; else
    status=$?
    echo "Namespace lookup failed; refusing cleanup (kubectl status $status)" >&2
    exit "$status"
  fi
  [ -z "$namespace_record" ] && { echo "Lab namespace is already absent"; exit 0; }
  IFS='|' read -r namespace_uid namespace_owner namespace_context <<< "$namespace_record"
  if [ "$namespace_owner" != "$KUBEDOJO_LAB_OWNER" ] || [ "$namespace_context" != "$KUBEDOJO_LAB_CONTEXT" ]; then
    echo "Refusing cleanup: namespace ownership or context marker does not match" >&2
    exit 1
  fi
  if [[ ! "$namespace_uid" =~ ^[0-9a-fA-F-]{36}$ ]] || { [ -n "${KUBEDOJO_LAB_NS_UID:-}" ] && [ "$namespace_uid" != "$KUBEDOJO_LAB_NS_UID" ]; }; then
    echo "Refusing cleanup: namespace UID is missing or is not the one Scenario 3 recorded" >&2
    exit 1
  fi
  printf '{"apiVersion":"v1","kind":"DeleteOptions","preconditions":{"uid":"%s"}}' "$namespace_uid" |
    lab_kubectl delete --raw "/api/v1/namespaces/$KUBEDOJO_LAB_NAMESPACE" -f -
  lab_kubectl wait --for=delete "namespace/$KUBEDOJO_LAB_NAMESPACE" --timeout=120s
) &&
  unset KUBEDOJO_LAB_NS_UID
```

[Deployment progress and rollback](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/):
a stalled Deployment reports its condition and keeps retrying; it does not
automatically roll back. [JSONPath keys containing periods](https://kubernetes.io/docs/reference/kubectl/jsonpath/)
need the escaping shown in cleanup.

Validation: 2026-09-05, kind Kubernetes 1.35.0 on Linux/arm64 with kubectl
1.35.0. The six command blocks produced two ready baseline replicas, a new
ReplicaSet/Pod with the unavailable tag and `ImagePullBackOff`, then two ready
replicas after rollback. Namespace and disposable cluster cleanup passed.
Registry availability and error wording can differ in your environment.
This is dated evidence from Kubernetes 1.35, before the lesson's 1.37 update.
The scenario was not run again on the 1.37 lab cluster, and that kubectl 1.35
run predates the `rollout undo` warning described above. <!-- exam-version-literal: historical 1.35 1.37 -->

### Scenario 4: Resource Constraint (OOM)

Checkpoint before continuing: record whether `config-app` became Ready after the ConfigMap was created, or what prevented verification. For the separately scoped rollout exercise, retain the actual failed-image and rollback evidence from its own instructions. Neither a successful command nor a solution's expected outcome replaces those observations.

This experiment retains a 500 MiB Python `bytearray`, writes to it at 4 KiB intervals, prints an allocation marker, and sleeps. [Python documents the zero-initialized allocation](https://docs.python.org/3.12/library/functions.html#func-bytearray); the writes do not create a second same-size bytes object. The failing Pod has a 100Mi memory request and limit. Require Kubernetes' observed [`OOMKilled` termination reason](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/#exceed-a-container-s-memory-limit), not exit code 137 alone, before creating the 600Mi comparison Pod.

Both Pods use the [official Python image](https://github.com/docker-library/official-images/blob/master/library/python) tag `python:3.12.14-alpine3.24`. A tag or manifest is not execution evidence: record image identity and actual behavior on your fixture. The scheduler accounts for 700Mi in their combined memory requests, in addition to the other exercise workloads; check available capacity before continuing. This synthetic comparison is not a production recommendation to raise memory limits.

```bash
cat <<'EOF' | app_lab apply -f -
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
      import time
      allocation = bytearray(500 * 1024 * 1024)
      for offset in range(0, len(allocation), 4096):
          allocation[offset] = 1
      print("allocated=524288000", flush=True)
      time.sleep(3600)
    resources:
      requests:
        memory: "100Mi"
      limits:
        memory: "100Mi"
EOF
```

**Task**: Predict the termination evidence, then inspect the actual result. If the image cannot run or the Pod cannot schedule, record that limitation; those failures are not OOM evidence. The solution refuses comparison creation without `OOMKilled` in a 120-second observation window. Existing helper request timeouts still apply to API calls; a response arriving after the observation deadline cannot pass the gate.

Before opening the solution, explain why exit code 137 alone cannot meet the gate, why the higher-limit Pod needs an allocation marker, and which identity and state fields should match across the two samples. Write down the evidence that would make you stop instead of claiming the comparison passed. The supplied helper performs these checks; explaining its result is part of the exercise.

<details>
<summary>Solution</summary>

```bash
app_lab_wait_oom() {
  local deadline=$((SECONDS + 120)) reasons previous current
  while (( SECONDS < deadline )); do
    reasons=$(app_lab get pod oom-app -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}{"|"}{.status.containerStatuses[0].state.terminated.reason}') || return
    (( SECONDS < deadline )) || break
    IFS='|' read -r previous current <<< "$reasons"
    if [[ $previous == OOMKilled || $current == OOMKilled ]]; then
      printf 'Observed oom-app termination reason: OOMKilled\n'; return 0
    fi
    sleep 2
  done
  echo 'No OOMKilled evidence within 120 seconds; comparison refused.' >&2
  return 1
}
app_lab_verify_oom() {
  local path baseline after_marker after logs attempt marker=false
  local uid container started restarts ready extra
  path='{.metadata.uid}{"|"}{.status.containerStatuses[0].containerID}{"|"}{.status.containerStatuses[0].state.running.startedAt}{"|"}{.status.containerStatuses[0].restartCount}{"|"}{.status.conditions[?(@.type=="Ready")].status}'
  app_lab wait --for=condition=Ready pod/oom-app-fixed --timeout=90s || return
  baseline=$(app_lab get pod oom-app-fixed -o "jsonpath=$path") || return
  IFS='|' read -r uid container started restarts ready extra <<< "$baseline"
  [[ -n $uid && -n $container && -n $started && $restarts == 0 && $ready == True && -z $extra ]] || {
    echo 'Comparison Pod lacks a fresh running, ready container; stop.' >&2; return 1;
  }
  for ((attempt=0; attempt<30; attempt++)); do
    logs=$(app_lab logs oom-app-fixed -c app) || return
    case $'\n'"$logs"$'\n' in
      *$'\nallocated=524288000\n'*) marker=true; break;;
    esac
    sleep 2
  done
  [[ $marker == true ]] || { echo 'Allocation marker not observed; stop.' >&2; return 1; }
  after_marker=$(app_lab get pod oom-app-fixed -o "jsonpath=$path") || return
  [[ "$after_marker" == "$baseline" ]] || { echo 'Container changed during allocation; stop.' >&2; return 1; }
  sleep 15
  after=$(app_lab get pod oom-app-fixed -o "jsonpath=$path") || return
  [[ "$after" == "$baseline" ]] || { echo 'Comparison state changed during observation; stop.' >&2; return 1; }
  printf 'allocated=524288000; matching state samples 15 seconds apart: %s\n' "$after"
}
app_lab_compare_oom() {
  app_lab_wait_oom || return

# Create only after the evidence gate; retain oom-app.
cat <<'EOF' | app_lab create -f - || return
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
      import time
      allocation = bytearray(500 * 1024 * 1024)
      for offset in range(0, len(allocation), 4096):
          allocation[offset] = 1
      print("allocated=524288000", flush=True)
      time.sleep(3600)
    resources:
      requests:
        memory: "600Mi"
      limits:
        memory: "600Mi"
EOF
  app_lab_verify_oom
}
app_lab_compare_oom
```

The verifier requires the exact allocation marker, then compares Pod UID, container ID, running start time, zero restart count and Ready=True before and after a 15-second interval. It also rejects an identity change while waiting for the marker. Log polling is limited to 30 attempts with two-second pauses; any failed API call stops verification. These are bounded state samples, not continuous monitoring or proof of long-term stability. Ready alone, a higher configured limit, or successful creation cannot satisfy the comparison.

</details>

### Card A: Empty application logs during ContainerCreating mean the process crashed after it started.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: empty application logs during ContainerCreating mean the process has not started, because kubelet is still preparing an image pull, a volume mount, a Secret, a ConfigMap, or network setup. Next action: read the Pod events for the dependency that is still being prepared, and do not treat the empty log stream as a crash after startup.

</details>

### Card B: A Running pod with many restarts is healthy, and its current logs are the failure.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: a Running pod with many restarts is not healthy merely because the current phase says Running, and the current logs belong to the newest process rather than the earlier failure. Next action: inspect previous logs and `lastState.terminated`, and pass `-c` to kubectl when the pod has multiple containers.

</details>

### Card C: A missing Secret always leaves the pod Running with empty environment variables.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: a missing Secret does not always leave the pod Running with empty environment variables. The usual sign is a container-creation failure whose Events say the Secret could not be found, because kubelet cannot materialize the environment or mounted volume promised by the Pod spec. The STATUS column is CreateContainerConfigError for a required env reference and ContainerCreating with FailedMount for a volume mount. Only a reference marked `optional: true` lets the container start without the Secret. Next action: read the waiting message and Events, then confirm the named object exists in the same namespace before you change the application.

</details>

### Card D: A ConfigMap that exists, but lacks a key the application reads and the Pod spec does not name, leaves the pod stuck in ContainerCreating the same way a missing ConfigMap does.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: when the Pod spec does not name the key, a present ConfigMap lets the container start, and the application may then exit because it rejects the input. A missing ConfigMap that the spec requires is different, and so is a required key the spec does name: kubelet blocks startup. A reference marked `optional: true` does not block it. Next action: if the spec names the key, read the events for that missing key; if only the application expects it, compare the input the process reads.

</details>

**Success Criteria**: Use these criteria to record verified results or unmet gates. The OOM comparison's matching samples roughly 15 seconds apart do not establish continuous health between samples or sustained stability. Do not count conceptual Secret, probe, init-container, or multi-container coverage as completed hands-on diagnosis.

- [ ] Create this run's kind cluster from the pinned `kindest/node:v1.37.0` image, pass the version check, and remove the cluster at the end with "Remove the lab cluster".
- [ ] Identify `crash-app` exit code `1` in terminated container state; inspect previous logs when available and record any missing evidence.
- [ ] Create `crash-app-fixed`, verify it becomes Ready, and retain the original failed Pod for comparison.
- [ ] Fix application failures caused by missing ConfigMaps by creating `app-settings` in the correct namespace.
- [ ] Diagnose the new ReplicaSet's image-pull failure, roll back `image-rollout`, and verify two ready replicas in its dedicated namespace.
- [ ] Observe `OOMKilled` before comparison creation; then capture `allocated=524288000` and matching running/ready identity samples with zero restarts 15 seconds apart for `oom-app-fixed`, or report the unmet gate without claiming a repair.

### Cleanup

Before cleanup, write a short evidence note for each exercise: hypothesis, actual observation, supplied or proposed repair, verification result, and any missing evidence. Keep configured defects, observed failures, and successful comparisons distinct; retain failed and corrected Pod evidence until this explicit teardown.

Explicit cleanup below deletes only the recorded Scenarios 1/2/4 namespace, including failed and corrected Pods. It uses a [UID-preconditioned DELETE](https://github.com/kubernetes/apimachinery/blob/v0.37.0/pkg/apis/meta/v1/types.go), bounded wait and final absence check. Failures retain the receipt for deliberate retry; never fall back to name-only deletion or remove finalizers.

```bash
app_lab_cleanup() {
  local actual
  [[ ${_APP_LAB_RECEIPT_OK:-} == true && -s ${_APP_LAB_RECEIPT:-} && -n ${_APP_LAB_NS:-} && ${_APP_LAB_UID:-} =~ ^[0-9a-fA-F-]{36}$ ]] || {
    echo 'No valid creation receipt; cleanup refused.' >&2; return 1;
  }
  _app_lab_identity || return
  actual=$(_app_lab_base get namespace "$_APP_LAB_NS" --ignore-not-found -o jsonpath='{.metadata.uid}' </dev/null) || return
  if [[ -n "$actual" ]]; then
    [[ "$actual" == "$_APP_LAB_UID" ]] || { echo 'Replacement namespace: stop.' >&2; return 1; }
    printf '{"apiVersion":"v1","kind":"DeleteOptions","preconditions":{"uid":"%s"}}' "$_APP_LAB_UID" |
      _app_lab_base delete --raw "/api/v1/namespaces/$_APP_LAB_NS" -f - || return
    _APP_LAB_DELETE_SENT=true; _app_lab_receipt || return
    _app_lab_base wait --for=delete "namespace/$_APP_LAB_NS" --timeout=120s || return
  elif [[ $_APP_LAB_DELETE_SENT != true ]]; then
    echo 'Namespace missing without confirmed deletion; reconcile receipt.' >&2; return 1
  fi
  actual=$(_app_lab_base get namespace "$_APP_LAB_NS" --ignore-not-found -o jsonpath='{.metadata.uid}' </dev/null) || return
  [[ -z "$actual" ]] || { echo 'Namespace still present; retain receipt.' >&2; return 1; }
  printf 'Confirmed namespace absent: %s. Retain receipt: %s\n' "$_APP_LAB_NS" "$_APP_LAB_RECEIPT"
}
app_lab_cleanup
```

There is no automatic EXIT cleanup when an interactive command is interrupted. If the creation response, session or receipt is lost, stop for fixture-owner reconciliation; never recover ownership by looking up the candidate's current UID. Retain the private receipt on failure and retry cleanup in the same session. It stores identifiers and a kubeconfig path, not credential contents; do not blindly source a receipt.

### Remove the lab cluster

Run this last, from the Setup terminal, after both scenario cleanups or whenever Setup failed after creating the directory. When this run created the cluster, it deletes it, which also removes every namespace and Pod the scenarios created, then the lab kubeconfig and directory, and clears the lab's variables and the helpers' state. It leaves your own `KUBECONFIG` as it was. If you want to practise the drills below on the lab cluster, do it before this block.

```bash
# Only for the cluster and directory created by this run's Setup block
: "${CKA52_LAB_DIR:?set by the Setup block}" "${CKA52_LAB_CLUSTER:?set by the Setup block}" "${CKA52_LAB_DOCKER_ID:?set by the Setup block}" &&
  if [[ ! $CKA52_LAB_DIR =~ ^/tmp/cka52-lab\.[[:alnum:]]{8}$ ||
    $CKA52_LAB_CLUSTER != "cka52-$(printf %s "${CKA52_LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$CKA52_LAB_DIR and $CKA52_LAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; false
  fi &&
  if ! recorded=$(<"$CKA52_LAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$CKA52_LAB_DOCKER_ID" ]]; then
    echo "The daemon record $CKA52_LAB_DIR/docker-id is missing or differs from CKA52_LAB_DOCKER_ID; nothing removed." >&2; false
  fi &&
  if ! cka52_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $cka52_daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run this block again." >&2; false
  fi &&
  if [[ ${CKA52_LAB_CREATED:-} == "$CKA52_LAB_CLUSTER" ]]; then
    { [[ -z ${CKA52_LAB_UID:-} || ${CKA52_LAB_DELETE_SENT:-} == "$CKA52_LAB_CLUSTER" ]] ||
      [[ $(kubectl --kubeconfig "$CKA52_LAB_DIR/kubeconfig" --cache-dir "$CKA52_LAB_DIR/cache" --context "kind-$CKA52_LAB_CLUSTER" \
        get namespace kube-system -o jsonpath='{.metadata.uid}') == "$CKA52_LAB_UID" ]] ||
      { echo 'This cluster is not the one this run created; nothing deleted.' >&2; false; }; } &&
    CKA52_LAB_DELETE_SENT=$CKA52_LAB_CLUSTER &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CKA52_LAB_CLUSTER" --kubeconfig "$CKA52_LAB_DIR/kubeconfig" &&
    if ! cka52_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
      echo "Cannot list kind clusters; kept $CKA52_LAB_DIR until deletion of $CKA52_LAB_CLUSTER is confirmed." >&2; false
    fi &&
    { ! grep -qx -- "$CKA52_LAB_CLUSTER" <<<"$cka52_clusters" ||
      { echo "kind still lists $CKA52_LAB_CLUSTER; run this block again." >&2; false; }; }
  fi &&
  rm -rf "$CKA52_LAB_DIR/cache" &&
  rm -f "$CKA52_LAB_DIR/kubeconfig" && if ! extra=$(find "$CKA52_LAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $CKA52_LAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; false; elif rm -f -- "$CKA52_LAB_DIR/docker-id" && rmdir -- "$CKA52_LAB_DIR"; then true; else printf '%s\n' "$recorded" > "$CKA52_LAB_DIR/docker-id"; false; fi &&
  unset CKA52_LAB_DIR CKA52_LAB_CLUSTER CKA52_LAB_CREATED CKA52_LAB_UID CKA52_LAB_DELETE_SENT CKA52_LAB_DOCKER_ID cka52_daemon \
    APP_LAB_KUBECONFIG APP_LAB_CONTEXT APP_LAB_CLUSTER_UID \
    KUBEDOJO_LAB_KUBECONFIG KUBEDOJO_LAB_CONTEXT KUBEDOJO_LAB_NAMESPACE KUBEDOJO_LAB_NS_UID \
    _APP_LAB_CONFIG _APP_LAB_CONTEXT _APP_LAB_CLUSTER_UID _APP_LAB_NS _APP_LAB_UID \
    _APP_LAB_DELETE_SENT _APP_LAB_RECEIPT _APP_LAB_RECEIPT_OK cka52_clusters
```

The first line stops the block before anything is deleted if any of its three variables is unset. The block then refuses, removing nothing, unless `CKA52_LAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `CKA52_LAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. If the block reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the block again. kind deletes a cluster by name, so the block asks for proof first: `CKA52_LAB_CREATED` must name this run's cluster, which only a successful `kind create cluster` in this run sets, and when Setup recorded a `kube-system` UID the cluster must still report it. Without that proof the block deletes no cluster and stops, or, when creation never succeeded, only removes the directory. Passing `--kubeconfig` keeps `kind delete cluster` away from your default kubeconfig, and `KIND_EXPERIMENTAL_PROVIDER=docker` makes it use the provider Setup used. Just before it runs `kind delete cluster`, the block records `CKA52_LAB_DELETE_SENT`; a second run of the block skips the identity check for that cluster, because after the delete its API server and context are gone and the check could only fail. After the delete, the block stores the output of `kind get clusters` and checks that this run's name is no longer listed; if kind cannot list clusters, or still lists the name, it stops and keeps the directory. If the identity check, `kind delete cluster` or that confirmation fails, for example because Docker is stopped, nothing else is removed: fix the cause and run the same block again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$CKA52_LAB_DIR/kubeconfig" "$CKA52_LAB_DIR/kubeconfig.lock"` and run the block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. Once the cluster is confirmed gone, the block removes the run's `kubectl` cache directory, the kubeconfig and the directory. `rmdir` removes the directory only when it is empty; if a failed `kind create cluster` left a `kubeconfig.lock` file there, remove that file and run the block again. After the cluster is gone, the namespace receipt printed by `app_lab_setup` refers to nothing that still exists, and you may delete that file. If you lose the Bash session, recover in a new one with the `CKA52_LAB_DIR=...`, `CKA52_LAB_CLUSTER=...` and `CKA52_LAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka52-lab.*` shows run directories, and each cluster name is `cka52-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `CKA52_LAB_DOCKER_ID=$(<"$CKA52_LAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `CKA52_LAB_CREATED=$CKA52_LAB_CLUSTER` and this block. Do this only for a run directory and cluster you know this exercise created.

### Practice Drills

These optional drills use the same reference-template targeting rules; substitute the placeholders before considering any command. They are not lab steps and name no environment of their own; to practise them on the lab cluster before you remove it, use `--kubeconfig "$CKA52_LAB_DIR/kubeconfig" --cache-dir "$CKA52_LAB_DIR/cache" --context "kind-$CKA52_LAB_CLUSTER"` and the namespace that Setup or Scenario 3 created. Treat them as timed recall only after you understand the evidence path, because speed without diagnosis can make you confidently wrong. The goal is to make the correct next command feel automatic once the Pod phase and Events have pointed you in the right direction.

### Drill 1: Quick Pod Status (30 sec)

```bash
# Task: Show Pods whose first app container has restart count > 0
kubectl --kubeconfig <kubeconfig> --context <context> get pods -A -o custom-columns='NAMESPACE:.metadata.namespace,NAME:.metadata.name,RESTARTS:.status.containerStatuses[0].restartCount' | awk 'NR > 1 && $3 ~ /^[0-9]+$/ && $3 > 0'
```

### Drill 2: Previous Logs (30 sec)

```bash
# Task: Get last 50 lines from previous container instance
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> logs <pod> -c <container> --previous --tail=50
```

### Drill 3: Exit Code Check (1 min)

```bash
# Task: Get exit code from crashed container
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'
# Or from describe:
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> describe pod <pod> | grep "Exit Code"
```

### Drill 4: Image Fix (1 min)

```bash
# Task: Update image in deployment
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> set image deployment/<name> <container>=<new-image>
```

### Drill 5: Create Missing ConfigMap (1 min)

```bash
# Task: Create ConfigMap from literal
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create configmap <name> --from-literal=key=value
# From file
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> create configmap <name> --from-file=<filename>
```

### Drill 6: Environment Variable Debug (1 min)

```bash
# Task: Check all env vars in running container
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> exec <pod> -c <container> -- env | sort
```

### Drill 7: Rollback Deployment (1 min)

```bash
# Task: Rollback to previous version
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout undo deployment/<name>
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> rollout status deployment/<name>
```

### Drill 8: Check Probe Config (1 min)

```bash
# Task: View probe configuration
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o yaml | grep -A 15 livenessProbe
kubectl --kubeconfig <kubeconfig> --context <context> -n <namespace> get pod <pod> -o yaml | grep -A 15 readinessProbe
```

## Learner check

> A Kubernetes 1.35 arm64 fixture, checked before this lesson's 1.37 update, produced `OOMKilled` at 100Mi and completed the allocation-marker and state comparison at 600Mi. This is dated, bounded evidence from that version, not a 1.37 result, a portability claim or a long-term stability claim. The comparison was not run again on the 1.37 lab cluster. <!-- exam-version-literal: historical 1.35 1.37 -->

The 600Mi comparison Pod is Ready, but its allocation marker is absent. Can you claim a repair? Explain what else the verifier must observe, and why the failed 100Mi Pod remains available for comparison.

---

## Sources

The kubernetes.io pages below were checked on 2026-11-29, when kubernetes.io served the Kubernetes 1.37 documentation. Feature stages come from the feature-gate table in the Kubernetes v1.37.0 source, and kubectl behaviour from the v1.37.0 kubectl source and the 1.36 and 1.37 changelogs. <!-- exam-version-literal: historical 1.36 1.37 -->

- [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — Backs pod phases, container states, restart behavior, CrashLoopBackOff semantics, init-container sequencing, readiness-related lifecycle concepts, and general pod-state troubleshooting vocabulary. Its "Container restarts", "Reduced container restart delay" and "Configurable container restart delay" sections give the default 10-second start, doubling, 300-second cap and 10-minute reset, the per-node `crashLoopBackOff.maxContainerRestartPeriod` range of `1s` to `300s`, the alpha `ReduceDefaultCrashLoopBackOffDecay` defaults of 1 and 60 seconds, container `restartPolicy` and `restartPolicyRules`, and the `RestartAllContainers` action. Its "Pod readiness to start containers" section says the condition becomes `True` after sandbox creation, network configuration and volume mounting, before image pulls.
- [Kubernetes v1.37.0 feature gates (`pkg/features/kube_features.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — At the v1.37.0 tag: `KubeletCrashLoopBackOffMax` beta and on since 1.35; `ReduceDefaultCrashLoopBackOffDecay` alpha and off; `ContainerRestartRules` beta and on since 1.35; `RestartAllContainersOnContainerExits` beta and on since 1.36; `KubeletEnsureSecretPulledImages` beta and on since 1.35; `PodReadyToStartContainersCondition` GA in 1.37. The kubelet's compiled-in defaults are `initialCrashLoopBackOff` of 10 seconds and the cap selection in `newCrashLoopBackOff` in [`pkg/kubelet/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go), and `MaxContainerBackOff` of 300 seconds in [`pkg/kubelet/apis/config/v1beta1/defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go). `doBackOff` in [`pkg/kubelet/kuberuntime/kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go) restarts a container with no back-off record at once, and `hasExpired` in [`client-go/util/flowcontrol/backoff.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/util/flowcontrol/backoff.go) resets the record after twice the cap. `PodLevelResources` is beta and on since 1.34 and `InPlacePodLevelResourcesVerticalScaling` beta and on since 1.36 (#137684); `InPlacePodVerticalScalingInitContainers` is GA in 1.37 (#140728). Restart-rule matching (`In`/`NotIn`, first match, fallback to the container's then the Pod's policy) is `ContainerShouldRestart` in [`pkg/api/v1/pod/util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/v1/pod/util.go). <!-- exam-version-literal: historical 1.34 1.35 1.36 1.37 -->
- [Kubernetes 1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — v1.36.0 entries: `kubectl describe` shows related Events by default only when the request resolves to exactly one object (kubernetes/kubernetes#137145); `kubectl rollout undo` warns on apply-managed resources (#137064); `kubectl logs -f` waits in `ContainerCreating` and `PodInitializing`, up to `--pod-running-timeout` (20 seconds by default, `defaultPodLogsTimeout` in the v1.37.0 [`kubectl logs` source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go)) (#136411); `kubectl logs` and `kubectl exec` list valid container names for an unknown `-c` (#136973); `RestartAllContainersOnContainerExits` promoted to beta (#136681). The exact rules are in the v1.37.0 sources for [`kubectl describe`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go), which turns Events off when more than one object matches or the exact name is not found (the prefix fallback), and [`kubectl rollout undo`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_undo.go), which prints the warning when the `kubectl.kubernetes.io/last-applied-configuration` annotation is present. <!-- exam-version-literal: historical 1.36 1.37 -->
- [Kubernetes 1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — v1.37.0 entries: `PodReadyToStartContainers` condition promoted to GA (#140488) and given a diagnostic message when `False` (#135300); `FailedToRetrieveImagePullSecret` Events emitted only when an image pull has failed (#138432); the kubelet recovers corrupted `subPath` mount points on container restart instead of leaving `CreateContainerConfigError` (#138856). The v1.37.0 [image manager](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/image_manager.go) starts the pull back-off on the first failed pull and returns `ErrImageNeverPull` for a cached image that fails the credential check under `imagePullPolicy: Never`. The 1.37 `httpGet` probe `protocol` field (H2C) is alpha and off by default, so this lesson does not teach it. <!-- exam-version-literal: historical 1.37 -->
- [kubernetes.io: sidecar containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) — A sidecar is an init container with `restartPolicy: Always`; the kubelet starts the next init container after the sidecar has started, or after its startup probe succeeds.
- [kubernetes.io: version skew policy, kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version, older or newer, of `kube-apiserver`; this sets the lab's client range.
- [kubernetes.io: probes, configuration fields](https://kubernetes.io/docs/concepts/workloads/pods/probes/#configure-probes) — `failureThreshold` consecutive failures make a check fail; a failed startup or liveness probe stops the container within its grace period; a failed readiness probe sets `Ready` to `False` and keeps the container running.
- [kubernetes.io: EndpointSlices, conditions](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions) — `ready` is `serving` and not `terminating`, and always `true` for Services with `publishNotReadyAddresses: true`.
- [kubernetes.io: Pod termination, stop signals](https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-stop-signals) — The image's `STOPSIGNAL` or the runtime default (SIGTERM for containerd and CRI-O) stops the container.
- [kubernetes.io: resource management, Pod-level resources](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification) and [node out-of-memory behaviour](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior) — A container without its own limit gets the Pod-level limit; the kernel OOM killer uses `oom_score_adj` derived from QoS.
- [kubernetes.io: resize container resources, limitations](https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations) — A resize cannot change the Pod's QoS class.
- [kubernetes.io: mounted ConfigMaps are updated automatically](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#mounted-configmaps-are-updated-automatically) — Projected files update eventually; `subPath` mounts never update. On 2026-11-29 this page still describes the delay as the sync period plus a TTL cache. The v1.37.0 kubelet defaults are more specific: in [`pkg/kubelet/apis/config/v1beta1/defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), `configMapAndSecretChangeDetectionStrategy` defaults to `Watch` and `syncFrequency` to one minute, and the strategy's documentation in the kubelet config types limits the TTL cache to the `Cache` strategy. This lesson follows the v1.37.0 defaults. <!-- exam-version-literal: historical 1.37 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — Publish the `kindest/node:v1.37.0` digest the lab pins and say the `@sha256` digest must be used to guarantee an image built for that release.
- [kubernetes.io: init containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/) — The official Init Containers concept page states that init containers run before app containers, sequentially, and gate app-container startup.
- [kubernetes.io: assign memory resource](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/) — The official memory-resource task shows a container being OOMKilled because its memory use exceeds the configured limit, which supports the operational point.
- [kubectl logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) — Backs exact kubectl logs behavior and flags such as container selection, follow mode, timestamps, tail, since, previous logs, and all-containers retrieval.
- [kubernetes.io: deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) — The Deployment concept documentation explicitly states that only a Pod-level `.spec.template.spec.restartPolicy` of `Always` is allowed in a Deployment pod template, and that `Recreate` kills all existing Pods before new ones are created.
- [kubernetes.io: job](https://kubernetes.io/docs/concepts/workloads/controllers/job/) — The Job concept documentation explicitly defines Jobs as one-off tasks that run to completion.
- [kubernetes.io: update deployment rolling](https://kubernetes.io/docs/tasks/run-application/update-deployment-rolling/) — The rolling-update task says stalled rollouts usually indicate new Pods are failing to start and recommends checking Deployment conditions and events.
- [Debug Running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) — Covers the core troubleshooting workflow for describe, logs, events, exec, and pod inspection.
- [Images](https://kubernetes.io/docs/concepts/containers/images/) — Documents image pull policy, private-registry authentication context, and ImagePullBackOff behavior, including the compiled-in 300-second pull back-off limit. Its "Ensure image pull credential verification" section describes `KubeletEnsureSecretPulledImages`, the `imagePullCredentialsVerificationPolicy` values and the `NeverVerifyPreloadedImages` default.
- [kubernetes.io: add ImagePullSecrets to a service account](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#add-imagepullsecrets-to-a-service-account) and [ServiceAccount admission controller](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) — Checked on 2026-12-31: the plain patch replaces the entire list, and a Pod receives the ServiceAccount's list only when its spec names no pull Secret. In the v1.37.0 [core/v1 types](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) the Pod's list merges by `name`; the ServiceAccount's is atomic. <!-- exam-version-literal: historical 1.37 -->
- [kubernetes.io: how apply calculates differences](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/#how-apply-calculates-differences-and-merges-changes) — Checked on 2026-12-31: apply deletes the fields that are present in `last-applied-configuration` and missing from the manifest.
- [Liveness, Readiness, and Startup Probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/) — Provides the authoritative semantics behind probe-triggered restarts, readiness gating, and startup protection.

## Next Module

Continue to [Module 5.3: Control Plane Failures](../module-5.3-control-plane/) to learn how to troubleshoot API server, scheduler, controller manager, and etcd issues.
