---
revision_pending: false
title: "Module 2.1: Deployments Deep Dive"
slug: k8s/ckad/part2-deployment/module-2.1-deployments
sidebar:
  order: 1
lab:
  id: ckad-2.1-deployments
  url: https://killercoda.com/kubedojo/scenario/ckad-2.1-deployments
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Core CKAD skill with multiple operations
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: Part 1 completed, understanding of Pods and ReplicaSets

---

## Learning Outcomes

After completing this module, you will be able to:
- **Implement** Deployment manifests and imperative commands that create, scale, and expose stateless applications.
- **Configure** rolling update strategies with `maxSurge`, `maxUnavailable`, `progressDeadlineSeconds`, and `revisionHistoryLimit`.
- **Diagnose** stalled rollouts by reading Deployment conditions, ReplicaSets, Pod events, and image pull failures.
- **Evaluate** when to pause, resume, rollback, restart, or recreate a Deployment during a release.

---

## Why This Module Matters

Hypothetical scenario: you are on call for a small API that normally runs three Pod replicas behind a Service. A developer ships a new container image, one new Pod serves traffic while another cannot pull its image, and customers begin seeing a mix of old behavior and delayed responses because the rollout is stuck halfway. The fastest useful engineer in that moment is not the person who memorized a command; it is the person who can explain which controller is waiting, which ReplicaSet owns each Pod, and which recovery action changes the least while restoring service.

Deployments are Kubernetes' standard controller for stateless application releases. They do not run containers directly. Instead, a Deployment writes the desired Pod template into a ReplicaSet, the ReplicaSet maintains the replica count, and the scheduler places the resulting Pods on Nodes. That extra layer can feel indirect at first, but it is the reason Kubernetes can roll forward gradually, keep old templates available for rollback, and reconcile back toward the desired state after a Pod or Node fails.

The CKAD exam uses Deployments because they combine several practical skills in one object. You must be able to create a Deployment quickly, inspect the Pods it owns, scale it without losing the selector relationship, update an image, diagnose a rollout that does not complete, and undo a bad release. Each of those actions is small by itself, yet production reliability comes from knowing how they interact under pressure.

In this module you will work through the full Deployment lifecycle with Kubernetes {{exam-version ckad}}. The examples preserve the operational moves you need for the exam: imperative creation, declarative YAML, rolling update parameters, rollout status and history, pause and resume, rollbacks, label safety, and timed drills. The goal is not to memorize every field in the API. The goal is to build a mental model strong enough that a failed rollout feels inspectable instead of mysterious.

## The Deployment Control Loop

A Deployment is a controller, which means it continuously compares the desired state stored in the Kubernetes API with the observed state in the cluster. When those two states differ, the controller tries to close the gap by creating, scaling, or deleting child objects. For Deployments, the child object is a ReplicaSet, and the ReplicaSet creates Pods from the Pod template embedded inside the Deployment.

For a managed Pod, follow its owner reference to the ReplicaSet and then to the Deployment. Scaling changes the replica count. During a [rolling update with several active sets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#proportional-scaling), the controller distributes the change proportionally. When an unpaused Deployment reconciles a changed template, it reuses a matching retained ReplicaSet or creates one. If you delete one Pod, the ReplicaSet replaces it to maintain the desired count.

Think of the Deployment as a release manager, the ReplicaSet as a production line, and the Pods as individual units coming off that line. The release manager decides which production line should run and how many units each line should produce. The workers do not negotiate the release plan; they only follow the template assigned to their line. A rollback can scale an older ReplicaSet back up without editing old Pods in place. The diagram abbreviates Pod names. [Generated names](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#how-a-replicaset-works) use the ReplicaSet name as a prefix.

```text
+---------------- Deployment: web-app ----------------+
| desired replicas: 3                                  |
| rollout strategy: RollingUpdate                      |
| Pod template: app=web, image=v1                      |
+--------------------------+---------------------------+
                           |
                           v
+---------------- ReplicaSet: web-app-6d8f9b6b4f ------+
| selector: app=web,pod-template-hash=6d8f9b6b4f       |
| creates and replaces Pods until desired count is met |
+---------------+----------------+---------------------+
                |                |
                v                v
        +-------------+  +-------------+  +-------------+
        | Pod web-1   |  | Pod web-2   |  | Pod web-3   |
        | image v1    |  | image v1    |  | image v1    |
        +-------------+  +-------------+  +-------------+
```

The selector is the contract that ties the Deployment to the ReplicaSets and Pods it owns. `spec.selector.matchLabels` must match labels in `spec.template.metadata.labels`, and Kubernetes treats the selector as immutable after creation because changing it could orphan existing Pods or capture Pods owned by a different controller. A beginner often sees labels as decoration, but for controllers they are the wiring.

The controller also tracks generations, which are useful when you need to know whether status has caught up with spec. `metadata.generation` increases when you change the Deployment spec or annotations, and `status.observedGeneration` reports the newest generation the controller has processed. If generation is ahead of observedGeneration, you may be looking at stale status. This matters when the API server accepted a change and the controller has not reconciled it yet.

The controller adds `pod-template-hash` to the ReplicaSet selector and Pod template to keep sets from overlapping. Use the hash to group Pods within this Deployment, then confirm ownership and compare templates. The hash is neither a revision number nor a reliable identifier across Deployments.

This standalone manifest for a separate example shows the important shape. The Deployment has metadata about the controller itself, then `spec.replicas`, `spec.selector`, and `spec.template`. The template is a nested Pod template, so container image, ports, resource requests, probes, environment variables, and template labels all live there. An effective change to `spec.template` triggers a rollout unless the Deployment is [paused](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#paused).

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
  labels:
    app: web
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
        image: nginx:1.21
        ports:
        - containerPort: 80
        resources:
          requests:
            memory: "64Mi"
            cpu: "250m"
          limits:
            memory: "128Mi"
            cpu: "500m"
```

The resource requests and limits are not required to create a Deployment, but they are part of a responsible Pod template. Requests tell the scheduler how much capacity the Pod needs before it can be placed. [CPU limits throttle usage. Memory can briefly exceed a limit before an out-of-memory kill.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits) A rollout strategy that looks safe on paper can still stall when every new Pod asks for more CPU or memory than the cluster can schedule.

| Component | Purpose |
|-----------|---------|
| `replicas` | Desired number of Pod copies to keep running |
| `selector.matchLabels` | Label query the Deployment uses to find its Pods |
| `template` | Pod specification copied into each new ReplicaSet |
| `strategy` | Rules for replacing old Pods with new Pods during updates |

Pause and predict. The Deployment selector is `app: web` and the Pod template label is `app: api`. What happens on creation?

<details>
<summary>Check your prediction</summary>

The API rejects the Deployment because the selector must match the template labels.
</details>

## Creating, Inspecting, and Scaling Deployments

There are two useful ways to create Deployments during CKAD work: imperative commands and declarative manifests. Imperative commands are fast when the requested object is simple and the exam clock is moving. Declarative YAML is better when the object needs several fields, when you want repeatability, or when you need to review an exact diff before applying it. A strong operator can move between both styles without changing the underlying mental model.

The examples through the quick reference are patterns with their own prerequisites. Use a disposable namespace and a fresh directory. The first two commands create Deployments with `app` set to the Deployment name. The third writes a local manifest. Edit it, then apply it separately to create `api`.

```bash
# Imperative creation
kubectl create deployment web-app --image=nginx:1.21 --replicas=3

# With port
kubectl create deployment api-server --image=nginx --port=80

# Generate YAML
kubectl create deployment api --image=httpd --replicas=2 --dry-run=client -o yaml > deploy.yaml
```

After creation, inspection should answer three separate questions. First, did the Deployment object accept the desired replica count? Second, did the ReplicaSet create the expected Pods? Third, are those Pods actually Ready, or are they only present? A Deployment can exist while every Pod is stuck in `ImagePullBackOff`, and a simple object listing will not explain enough unless you inspect the child resources.

Scaling changes `spec.replicas` without creating a rollout revision. If another ReplicaSet appears, check history and events for an earlier update or a missing set. The following patterns assume both Deployments above exist.

```bash
# Scale to 5 replicas
kubectl scale deployment web-app --replicas=5

# Scale to zero (stop all pods)
kubectl scale deployment web-app --replicas=0

# Scale multiple deployments
kubectl scale deployment web-app api-server --replicas=3
```

An autoscaler can change your manual count. A [HorizontalPodAutoscaler](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation) with a positive minimum stops scaling if you set the target to zero. To reactivate it, scale the target to at least one replica. Check which controller writes the field before assuming your change will persist.

```bash
kubectl get pods -l app=web-app

# Check deployment status
kubectl get deployment web-app

# Detailed status
kubectl describe deployment web-app | grep -A5 Replicas
```

The query includes every Pod labeled `app=web-app` in the namespace. The imperative example uses that label. The standalone manifest uses `app=web`. Read the target's selector and check owner references before counting Pods.

Declarative scaling is just as simple in YAML: change `spec.replicas` and apply the manifest. The advantage is auditability. The risk is that a stale local file can overwrite fields someone else changed if you are careless with full-object apply. For CKAD, a generated manifest edited in place is usually acceptable, but the habit to build is reading the target object before applying changes that affect release behavior.

Exposure is related to Deployment work but owned by a Service. `kubectl expose deployment production --port=80` creates a Service using the Deployment's `spec.selector.matchLabels`. [Automatic conversion](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/#synopsis) requires a selector with only equality matches. If you update the Deployment image, the Service usually stays unchanged because traffic should continue to follow the stable app label. If you change template labels carelessly, the Service may have no endpoints even while the Deployment is Ready.

Namespaces are another practical boundary. In exam or lab work, a disposable namespace makes cleanup easy and reduces the chance that a broad selector catches unrelated Pods. In production, namespaces also connect to quotas, network policy, and RBAC, so a rollout that works in one namespace can fail in another because resource quota blocks the new ReplicaSet. When a Deployment cannot create Pods, check namespace-level constraints before blaming the Deployment manifest.

Predict the READY column for three desired replicas, two Ready Pods and one Pod waiting for an image pull. Where would you find the error?

<details>
<summary>Check your prediction</summary>

Expect `2/3`. Use `kubectl get pods` to locate the affected Pod, then `kubectl describe pod NAME` and its Events to investigate the pull.
</details>

## Rolling Updates and Strategy Math

A rolling update scales up the ReplicaSet for the desired template within the surge budget and scales older sets down within the unavailable budget. A simple handoff involves two sets. [Overlapping updates](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rollover-aka-multiple-updates-in-flight) can leave several old sets active.

```mermaid
graph TD
    subgraph Deployment ["Deployment (Orchestrator)"]
        D[web-app]
    end

    subgraph RS_New ["New ReplicaSet (v1.22)"]
        RS2[ReplicaSet 2]
        P4((Pod 4<br/>v1.22))
        P5((Pod 5<br/>v1.22))
    end

    subgraph RS_Old ["Old ReplicaSet (v1.21)"]
        RS1[ReplicaSet 1]
        P1((Pod 1<br/>v1.21))
        P2((Pod 2<br/>Terminating))
    end

    D -- "Scales up" --> RS2
    D -- "Scales down" --> RS1

    RS2 --> P4
    RS2 --> P5
    RS1 --> P1
    RS1 -.-> P2

    classDef deploy fill:#326ce5,stroke:#fff,stroke-width:2px,color:#fff;
    classDef rs fill:#2b3a42,stroke:#fff,stroke-width:2px,color:#fff;
    classDef pod fill:#68a063,stroke:#fff,stroke-width:2px,color:#111;
    classDef terminating fill:#e53935,stroke:#fff,stroke-width:2px,color:#fff,stroke-dasharray: 5 5;

    class D deploy;
    class RS1,RS2 rs;
    class P1,P4,P5 pod;
    class P2 terminating;
```

The strategy fragment below sets two budgets. `maxSurge` limits the extra replicas the controller requests across ReplicaSets. `maxUnavailable` limits how far it can reduce availability during replacement.

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
```

| Setting | Description | Example |
|---------|-------------|---------|
| `maxSurge` | Extra desired replicas across ReplicaSets | `1` or `25%` |
| `maxUnavailable` | Desired Pods allowed to be unavailable during update | `0` or `25%` |

With four desired replicas, `maxSurge: 1` budgets five replicas across ReplicaSets. [Terminating Pods can push the visible total above five](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment). Starting with four available Pods, `maxUnavailable: 0` prevents the controller from scaling down a healthy old Pod before a replacement becomes available. It can remove unhealthy replicas. A failure can still drop availability below four.

Both percentages default to 25%. Surge rounds up and unavailable rounds down. Explicit zeros for both are invalid. With one replica, zero surge and 25% unavailable both resolve to zero, so the [controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L883-L900) allows one unavailable replica. Use integers for small counts when you need an exact budget.

Readiness is what turns rollout math into user safety. A Pod that exists is not automatically an available replica; it must become Ready and, when configured, remain Ready long enough to satisfy availability timing. Without a readiness probe, Kubernetes may treat a container as ready as soon as it starts, even if the application inside still needs to load caches or open downstream connections. A rollout strategy can only protect users if readiness reflects real serving ability.

A positive `minReadySeconds` requires sustained readiness without a container crash before a Pod counts as available. This can slow a rollout. At the default of zero, Ready counts immediately. Service routing uses endpoint readiness independently of this timer.

Use the container name for a targeted update. Quote `'*'` to select all containers, including init containers. For the imperative `web-app` example, choose one image command and optionally run the annotation. Reapplying the same image value leaves the template unchanged. Annotate the Deployment to record the change cause.

```bash
# Update container image
kubectl set image deployment/web-app nginx=nginx:1.22

# Optional annotation after either update
kubectl annotate deployment web-app kubernetes.io/change-cause="Update nginx to 1.22" --overwrite

# Alternative to set image
kubectl patch deployment web-app -p '{"spec":{"template":{"spec":{"containers":[{"name":"nginx","image":"nginx:1.22"}]}}}}'
```

You can also batch several template changes into a single rollout. Pausing a Deployment tells the controller to keep accepting spec changes without starting a new ReplicaSet for each one. This is useful when an image, environment variable, and resource limit must change together. It is not a way to stop all traffic; existing Pods keep running while the Deployment is paused.

Pausing has one operational edge: a paused Deployment will not roll out newer template changes until it is resumed, but scaling can still change active ReplicaSets. A matching retained template can still receive a new revision number. If you pause for a batch, make the intended changes, verify the final template, and resume deliberately. Leaving a Deployment paused creates confusion for the next operator who expects an image update to start immediately.

```bash
# Pause rollout for batched changes
kubectl rollout pause deployment/web-app

# Make multiple changes while paused
kubectl set image deployment/web-app nginx=nginx:1.23
kubectl set resources deployment/web-app -c nginx --limits=memory=256Mi

# Resume rollout
kubectl rollout resume deployment/web-app
```

`RollingUpdate` is the default for workloads that tolerate version overlap. During an upgrade, [Recreate](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#recreate-deployment) waits for the old Pods to stop before creating new ones. Expect a gap if these are the only backends. Manual Pod deletion can overlap replacement with termination, so use separate safeguards for single-writer safety.
Choose one fragment under `spec`.

```yaml
# RollingUpdate (default) - gradual replacement
strategy:
  type: RollingUpdate

```

```yaml
# Recreate
strategy:
  type: Recreate
```

Use `Recreate` only when concurrency is more dangerous than downtime. A legacy process that writes to local disk without coordination may be safer with a short outage than with two versions writing incompatible data. For most web workloads, the better answer is to make the application backward compatible, use readiness probes, and keep `RollingUpdate` with conservative availability settings.

Backward compatibility is the hidden requirement behind most zero-downtime rollouts. If version two writes data that version one cannot read, a rolling update can hurt users even when every Pod stays Ready. Deployments can control Pod replacement order, but they cannot make application protocols compatible. For database-backed applications, plan migrations so old and new versions can overlap, then remove old compatibility code in a later release after the rollout has settled.

StatefulSets solve a different problem and should not be confused with Deployments. They give Pods stable identities and ordered rollout behavior, which matters for clustered databases and similar systems. In Kubernetes {{exam-version ckad}}, [StatefulSet maxUnavailable](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#maximum-unavailable-pods) is beta and enabled by default. It defaults to one, rounds percentages up and disallows zero. Choose it because identity and storage semantics are required, not because a Deployment rollout is temporarily hard. The following fragment belongs under the StatefulSet's `spec`.

```yaml
updateStrategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 2
```

Predict what happens with `maxSurge: 2` and `maxUnavailable: 0` when five available replicas fill all capacity and no replacement fits.

<details>
<summary>Check your prediction</summary>

The controller requests two replacements. They stay Pending. Scaling down an available old replica would exceed the unavailable budget. Add capacity or assess the risk of allowing one unavailable replica.
</details>

## Monitoring, Conditions, and Stalled Rollouts

Use `kubectl rollout status` to wait for completion. A client timeout ends the wait. Check the Deployment conditions to see whether the controller reported a missed progress deadline. The following inspection patterns assume the imperative `web-app` with completed updates.

The next three counts exclude terminating Pods. Check `.status.terminatingReplicas` for terminating Pods when the feature is enabled. `updatedReplicas` counts Pods for the desired template, even if unscheduled. `readyReplicas` and `availableReplicas` count Ready and available Pods across all sets. Available Pods have met the readiness duration. Compare the new ReplicaSet's desired, current, Ready and available counts. A low updated count can mean normal pacing or failed creation. Inspect individual Pods for scheduling or readiness problems.

```bash
kubectl rollout status deployment/web-app --timeout=60s
```

History lists retained ReplicaSet revisions and any recorded change causes. A rollback can reuse a template under a newer number. Inspect the retained numbers first and substitute one of them for `2` below.

```bash
# List revision history
kubectl rollout history deployment/web-app

# See specific revision details
kubectl rollout history deployment/web-app --revision=2

# Check current revision
kubectl describe deployment web-app | grep -i revision
```

Read type, status and reason together. A quota or admission rejection can prevent Pod creation. For an existing unscheduled Pod, inspect its scheduling condition and Events.

```bash
kubectl get deployment web-app -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}'

# Detailed conditions
kubectl describe deployment web-app | grep -A10 Conditions
```

| Condition | Meaning |
|-----------|---------|
| `Available` | True means the minimum availability threshold is met |
| `Progressing` | True can indicate progress or completion (`NewReplicaSetAvailable`). False can indicate a stalled rollout. |
| `ReplicaFailure` | True can indicate a failed Pod creation or deletion |

When progress stalls beyond `progressDeadlineSeconds`, the controller reports `Progressing=False` with reason `ProgressDeadlineExceeded` and keeps reconciling without automatic rollback. The deadline must exceed `minReadySeconds` and is suspended while paused. This fragment shows the default.

```yaml
spec:
  progressDeadlineSeconds: 600
```

An image pull failure is the classic stuck rollout. The new ReplicaSet exists, new Pods are created, and those Pods remain waiting because the image tag is wrong or the registry is unavailable. The old ReplicaSet may remain partially scaled depending on strategy settings. Your recovery options are to set a valid image, undo the rollout, or pause while you investigate. The safe option depends on whether existing Pods are still serving correctly.

Suppose `nginx:nonexistent-tag` cannot be pulled. Predict what happens after `kubectl set image deployment/web-app nginx=nginx:nonexistent-tag`. How would you restore a known good previous release?

<details>
<summary>Check your prediction</summary>

The new Pods cannot become Ready. Check pull events and history, then use `kubectl rollout undo deployment/web-app` if the previous revision is safe. Verify rollout status and test the Service.
</details>

ReplicaSet inspection explains which template is active and how many Pods each revision owns. Use history to identify revisions. After a successful update you might see one set at three replicas and an older one at zero. If both old and new ReplicaSets have desired Pods for a long time, look for readiness failures, capacity shortages, or an unavailable budget that prevents scale-down.

```bash
kubectl get rs -l app=web-app
```

Pod events finish the story because they show scheduler and kubelet reasons. `Pending` might mean insufficient CPU, a missing PersistentVolumeClaim, or an unsatisfied node selector. `ImagePullBackOff` points at registry access or image naming. [CrashLoopBackOff](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts) signals repeated restarts with a delay. Check the last exit code, logs and probes. Even a successful exit can restart under `Always`.

Events also have ordering, which helps separate root cause from consequences. A Pod may show repeated pull failures, then backoff messages, then readiness failures after a later successful start. Read from the earliest relevant warning forward instead of stopping at the last line. In a fast exam environment, that habit keeps you from fixing the symptom while missing the first rejection that caused the rollout to stall.

The useful diagnostic order is deliberate: Deployment, ReplicaSet, Pod, events. Start at the controller to see the desired state and conditions. Move down to ReplicaSets to map revisions. Move down again to Pods to see readiness and waiting reasons. Then read events to look for clues. Events are best-effort evidence, so compare them with conditions, container state and logs.

Check the Service's EndpointSlices and their readiness conditions. The Endpoints API is deprecated. [Test DNS and send a request through the Service](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices) from a client Pod to verify the path users need.

## Rollbacks, Restarts, and Revision History

A rollback restores an earlier Pod template. The controller can reuse its ReplicaSet and assign it a higher revision number. The old number can disappear from history. Check the restored template and status. Without a number, undo selects the second-highest retained revision. If the template already matches, kubectl skips the rollback.

```bash
kubectl rollout history deployment/web-app
# Choose one undo
kubectl rollout undo deployment/web-app

# Alternative if revision 2 is still listed
kubectl rollout undo deployment/web-app --to-revision=2

# After either undo
kubectl rollout status deployment/web-app --timeout=120s
kubectl rollout history deployment/web-app
```

After completion, cleanup can immediately remove excess old ReplicaSets. `revisionHistoryLimit` defaults to ten old sets. Zero permits updates but removes rollback history after cleanup. Incomplete rollouts can leave more sets than the limit. This fragment keeps five.

```yaml
spec:
  revisionHistoryLimit: 5
```

Restart keeps the image reference and changes a Pod-template annotation. Use it for configuration read only at startup or supplied through environment variables. [Ordinary ConfigMap volumes update eventually](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically). A `subPath` mount misses those updates.

A changed image, resource limit, label, annotation, environment variable, probe or command in the template can trigger replacement. Editing top-level Deployment metadata leaves the Pod template intact. Resume a paused Deployment before undo or restart. Choose one restart pattern below and use a new timestamp.

```bash
# Use the configured strategy
kubectl rollout restart deployment/web-app

# Alternative with a distinct annotation value
kubectl patch deployment web-app -p '{"spec":{"template":{"metadata":{"annotations":{"restart.kubedojo.io/requested-at":"'$(date +%s)'"}}}}}'
```

Be careful with shell quoting when you use patches. The command above relies on single-quoted JSON with a shell expansion inserted in the middle, which works in POSIX-style shells but is easy to mistype. During CKAD, a generated YAML file is often safer when the patch becomes hard to read. Fast is good only when you can still see exactly what you are changing.

A rollback should end with verification, not relief. Run `kubectl rollout status`, inspect the image, and check that the desired Pods are Ready. If the Deployment was exposed through a Service, verify the selector and send a request through the Service. A successful rollback that leaves the Service pointing at the wrong label is still a failed recovery from the user's perspective.

Not every failed rollout should be rolled back. Quota can reject creation of a surge Pod. Insufficient CPU or memory can leave an admitted Pod Pending. Check which happened before choosing rollback. If the new image is wrong and the old Pods are still serving, rollback is usually clear. If the new version already changed external state, you need application context before returning to an old template. Kubernetes gives you the mechanism, but you still choose the recovery path.

Rollback history also depends on retention. If `revisionHistoryLimit` is too low, the specific revision you want may no longer exist as a retained ReplicaSet. In that case, `rollout undo --to-revision` cannot restore what the controller has already discarded. Keep enough history for realistic recovery, and store release metadata outside the cluster when audit or compliance requirements need a longer record than ReplicaSets should provide.

## Labels, Selectors, and Template Ownership

Labels are the language Kubernetes controllers use to group objects. A Deployment selector chooses Pods by label, a Service selector sends traffic to Pods by label, and your diagnostic commands often filter by label. When those labels are consistent, you can move quickly. When they drift, the cluster may be healthy while your mental picture is wrong.

The Deployment selector must match the Pod template labels. Extra template labels are allowed, and they are useful for dimensions such as `tier`, `version`, or `environment`. Missing `matchLabels` entries are not allowed because the controller would create Pods it could not select. The example is a spec fragment.

```yaml
spec:
  selector:
    matchLabels:
      app: web
      tier: frontend
  template:
    metadata:
      labels:
        app: web
        tier: frontend
        version: v1
```

Changing labels has two very different meanings depending on where the label lives. A label on the Deployment metadata changes how the Deployment object appears in searches, without changing Pod labels. A label under `spec.template.metadata.labels` changes the Pod template, triggers a rollout when unpaused, and can affect Service routing if the Service selector uses that label.

```bash
# Add label to deployment metadata only
kubectl label deployment web-app environment=production

# Add label to pods via the template, which triggers a rollout
kubectl patch deployment web-app -p '{"spec":{"template":{"metadata":{"labels":{"version":"v2"}}}}}'
```

This is why Service selectors should usually target stable identity labels, not release labels. If a Service selects `app=web`, changing a Pod's `version` label does not break traffic. If the Service selects `version=v1`, a rollout to `version=v2` may remove every endpoint until the Service is updated. Sometimes that is intentional for canary routing, but it should never happen by accident.

Canary and blue-green patterns use labels intentionally, but they require a traffic plan outside the Deployment itself. A Deployment can create Pods with a new label, yet a Service decides whether traffic follows that label. If you are not deliberately designing a routing split, keep the Deployment and Service selectors boring. Reliable rollouts usually come from stable selectors plus readiness, not from clever label changes during an incident.

Selectors also explain why manual Pod edits are weak operations. Editing a running Pod does not change the Deployment template, so the next replacement Pod will be created from the old template. If you need the change to survive, edit the Deployment or apply a manifest that changes `spec.template`. Treat direct Pod edits as debugging experiments, not durable configuration.

Reference patterns only. Substitute names, an image and a replica count. Status follows Deployment progress. History reads retained ReplicaSets. Choose commands for the current state, including available history for undo.

```bash
# Create
kubectl create deployment NAME --image=IMAGE --replicas=N

# Scale
kubectl scale deployment NAME --replicas=N

# Update image
kubectl set image deployment/NAME CONTAINER=IMAGE

# Update resources
kubectl set resources deployment/NAME -c CONTAINER --limits=cpu=200m,memory=512Mi

# Rollout status
kubectl rollout status deployment/NAME

# Rollout history
kubectl rollout history deployment/NAME

# Rollback
kubectl rollout undo deployment/NAME

# Pause/Resume
kubectl rollout pause deployment/NAME
kubectl rollout resume deployment/NAME

# Restart using the Deployment's strategy
kubectl rollout restart deployment/NAME
```

## Patterns & Anti-Patterns

Good Deployment practice is mostly about making controller behavior boring. You want each rollout to have a clear trigger, enough capacity to make progress, labels that keep traffic attached to the right Pods, and verification that catches failure before users do. The patterns below are practical because they reduce ambiguity at the exact moments when ambiguity is most expensive.

| Pattern | When to Use | Why It Works |
|---------|-------------|--------------|
| Generate YAML, then apply | The Deployment needs strategy, resources, labels, or reviewable config | The command gives you valid structure while the file captures repeatable intent |
| Use conservative surge math | The application is user-facing and spare capacity exists | `maxUnavailable: 0` protects available replicas during scale-down while `maxSurge` gives the controller room to start replacements |
| Annotate meaningful changes | Several people operate the same Deployment | Rollout history becomes easier to interpret during rollback decisions |
| Verify from Deployment to Pods | A rollout is slow, stuck, or surprising | Each layer narrows the cause without guessing from a single status line |

Anti-patterns usually come from treating a Deployment as if it were a script. A script runs once and ends, but a controller keeps reconciling. If you manually delete Pods, patch child ReplicaSets, or change labels without understanding selector ownership, Kubernetes may undo your work or preserve the wrong state with perfect consistency.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Editing Pods for permanent fixes | Replacement Pods lose the manual change | Change the Deployment template and let a rollout recreate Pods |
| Using `Recreate` for ordinary web releases | Users can lose service if no other backends serve traffic | Keep `RollingUpdate` and design the app for version overlap |
| Setting `maxUnavailable: 100%` casually | The rollout can remove all serving Pods at once | Use explicit small integers or tested percentages |
| Ignoring old ReplicaSets | Rollback history becomes confusing or unavailable | Set a deliberate `revisionHistoryLimit` and annotate release causes |

The scaling pattern has a separate trap: manual replica counts are not ownership boundaries. If another controller manages replicas, your value may not last. In clusters with autoscaling, check for a HorizontalPodAutoscaler before declaring that a scale command "did not work." The Deployment accepted your write, but another controller may have written a different desired state afterward.

The selector pattern is stricter than most learners expect. Stable labels such as `app`, `component`, and `tier` are good selector candidates because they describe identity. Labels such as `version`, `track`, or `release` change more often, so they belong in template metadata only when the rollout and Service strategy have been designed for that change.

## Decision Framework

Choose your Deployment action by first identifying the field or behavior you need to change. If the desired number of Pods changed, scale. If the Pod template changed, roll out. If the rollout is bad and the previous template is known good, undo. If the same template needs fresh Pods, restart. If multiple template fields must change together, pause, patch, and resume.

| Situation | Primary Action | Follow-Up Check | Main Risk |
|-----------|----------------|-----------------|-----------|
| Need more or fewer identical Pods | `kubectl scale deployment NAME --replicas=N` | `kubectl get deployment NAME` and Pod readiness | Autoscaler may later change the count |
| Need a new image | `kubectl set image deployment/NAME CONTAINER=IMAGE` | `kubectl rollout status deployment/NAME` | Wrong container name or bad image tag |
| Need several template changes together | Pause, make changes, resume | Compare history before and after resume | Forgetting to resume leaves future changes pending |
| New rollout is failing | Inspect conditions, ReplicaSets, Pods, and events | Decide patch forward or undo | Guessing from status without reading events |
| Previous version is safer | `kubectl rollout undo deployment/NAME` | Status, image, Pods, and a Service request | Rolling back to a template that is no longer compatible |
| Same template needs fresh Pods | `kubectl rollout restart deployment/NAME` | Status and Pod ages | Restart still needs capacity and readiness |
| Versions cannot overlap | `strategy.type: Recreate` | Expected downtime window | An outage is possible without other backends |

The fastest decision path during an incident is a small flow. Ask whether traffic is currently healthy. If yes, you can pause or patch carefully. If no, ask whether the previous template is known good. If it is known good, undo and verify. If it is not known good, diagnose events before changing more fields because an uninformed patch can make the recovery path harder.

```text
Release problem observed
        |
        v
Is current traffic healthy enough to investigate?
        |
   +----+----+
   |         |
  yes        no
   |         |
   v         v
Pause or inspect     Is previous template known good?
conditions/events            |
   |                     +----+----+
   v                     |         |
Patch forward          yes         no
and resume              |          |
                         v          v
                 Rollout undo     Inspect Pods/events
                 and verify       before more changes
```

Use declarative manifests when the decision includes more than one field or when a reviewer needs to understand the intended object. Use imperative commands when the operation is narrow and reversible, such as scaling for an exam task or updating a single image. The boundary is not ideology. It is whether the command communicates enough intent to be safe.

For small replica counts, prefer explicit integers in rollout strategy. `maxUnavailable: 1` is easier to reason about than a percentage when there are only two or three Pods. For larger fleets, percentages can scale naturally as the replica count changes. The decision depends on whether your main constraint is human clarity or proportional rollout speed.

For rollback, decide before you type whether you are restoring service or collecting evidence. If users are down and the old version is known good, restore first and inspect second. If the rollout is slow but users are still served, inspect first because the problem may be capacity, readiness, or an image tag that can be patched forward without returning to old behavior.

For the exam, translate each prompt into an object and a field before choosing syntax. "Scale the app" means Deployment `spec.replicas`. "Update the container image" means Deployment `spec.template.spec.containers[].image`. "Undo the previous deployment" means Deployment rollout history. "Make Pods receive a new label" means template metadata, not top-level metadata. This field-first reading prevents many command mistakes.

For production, add a time dimension to the same framework. A safe rollout is not only the one that eventually succeeds; it is the one that exposes failure early enough to reverse or patch forward while old capacity still exists. Tight readiness, reasonable progress deadlines, and visible rollout status make that time dimension measurable. Without them, the Deployment controller still works, but people notice problems later.

## Did You Know?

- `kubectl rollout restart` changes the Pod template annotation and uses the configured strategy. With `Recreate`, expect an interruption.
- Deployments keep old ReplicaSets scaled to zero for rollback. The default `revisionHistoryLimit` is **10** old ReplicaSets retained — set it explicitly in production so rollback depth matches your release policy.
- The default Deployment strategy is `RollingUpdate` with `maxSurge: 25%` and `maxUnavailable: 25%`; `Recreate` is a deliberate downtime tradeoff rather than a safer default.
- On Kubernetes {{exam-version ckad}}, the default progress deadline is **600** seconds. The controller reports a stall and keeps retrying.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Selector does not match template labels | The author treats labels as descriptive text instead of controller wiring | Make every `matchLabels` entry appear in `spec.template.metadata.labels` before applying |
| Using `Recreate` for a normal web service | It looks simpler than reasoning about surge and unavailable budgets | Use `RollingUpdate` unless overlapping versions are truly unsafe |
| Setting `maxUnavailable: 0` without spare capacity | The rollout needs surge Pods before it can remove old Pods | If no replacement fits, add capacity or allow one unavailable Pod after checking risk |
| Forgetting rollout status after an image update | The command returns after writing the new template, not after proving success | Run `kubectl rollout status` and inspect events when it times out |
| Labeling only Deployment metadata | The label appears on the controller but not on created Pods | Patch `spec.template.metadata.labels` when Pod labels must change |
| Rolling back without checking Service endpoints | The Deployment may be Ready while traffic selection is broken | Check Pod labels and EndpointSlices, then test a request |
| Treating restart as risk free | Replacement Pods need capacity and readiness | Watch rollout status and ensure capacity before restarting critical workloads |

## Quiz

<details>
<summary>Your team updates <code>deployment/api-server</code> from <code>api:v1</code> to <code>api:v2</code>, and <code>kubectl rollout status</code> times out. New Pods show <code>ImagePullBackOff</code>, while the old ReplicaSet still has Ready Pods. What do you check first, and what is the safest recovery if <code>api:v1</code> was known good?</summary>

Start by confirming the Deployment conditions, then inspect the new Pods' events to verify the image pull failure. The safest recovery is `kubectl rollout undo deployment/api-server` when the previous version is known good, followed by `kubectl rollout status deployment/api-server`. Kubernetes will not automatically roll back because it cannot know whether the old version is safe for your current data or dependencies. Test a request through the Service, then fix the image reference or registry access before attempting a new rollout.
</details>

<details>
<summary>You need to change both the image and memory limit of <code>deployment/web-app</code>, but you want one rollout revision rather than two. Which Deployment operation should you use?</summary>

Pause the Deployment with `kubectl rollout pause deployment/web-app`, make both template changes, and then run `kubectl rollout resume deployment/web-app`. Existing Pods keep running. Avoid intermediate templates that match retained sets, which can be renumbered even while paused. After resuming, verify with `kubectl rollout status` and compare history before and after resume. Check the image and limit in the new revision. This is better than issuing separate unpaused commands when the two changes must be tested together.
</details>

<details>
<summary>A four replica Deployment uses <code>maxSurge: 1</code> and <code>maxUnavailable: 0</code>. During an update, what limits apply to desired replicas and scale-down, and why can the rollout still stall?</summary>

The controller budgets five desired replicas across ReplicaSets. Terminating Pods can take the visible count higher. Starting with four available Pods, the controller must wait for an available replacement before scaling down a healthy Pod. A failure can still drop availability. If no replacement fits, add capacity or allow bounded unavailability after assessing the risk.
</details>

<details>
<summary>You scaled <code>deployment/worker</code> to six replicas, but a few minutes later it is back at three. The Deployment accepted your command. What likely changed the value back?</summary>

Another controller probably owns or rewrites the replica count, most commonly a HorizontalPodAutoscaler. `kubectl scale` writes `spec.replicas`, but it does not prevent other controllers from reconciling the same field later. Check for an HPA that targets the Deployment and read its metrics and bounds. If autoscaling is intended, change the HPA limits or metrics rather than fighting the Deployment replica count manually.
</details>

<details>
<summary>You patched <code>metadata.labels.environment=production</code> on a Deployment, then a Service selecting <code>environment=production</code> still has no endpoints. What went wrong?</summary>

The Service matches actual Pod labels. Put the label under `spec.template.metadata.labels` for durable replacement. Existing Pods keep their labels until edited or replaced. Watch the rollout and check the new Pods and EndpointSlices.
</details>

<details>
<summary>A rollback to revision two succeeds, but rollout history now shows a newer revision number. Did Kubernetes fail to restore the old version?</summary>

No. The controller can reuse the ReplicaSet for revision two and give it a newer number. The old entry can disappear from history. Verify the restored image and Pod readiness.
</details>

<details>
<summary>A legacy single-writer application corrupts data if two versions run at the same time. Which Deployment strategy fits, and what must you communicate before using it?</summary>

Use `strategy.type: Recreate` to avoid version overlap during an upgrade. Communicate the service gap and check that dependents can tolerate it. Manual deletion can still overlap a terminating Pod and its replacement. Enforce single-writer access separately.
</details>

## Hands-On Exercise

Use a fresh Bash shell (4.2 or later), Docker, kind v0.33.0, a compatible kubectl and Docker Hub access. Setup creates a private Kubernetes {{exam-version ckad}} cluster and the `ckad-deployments` namespace. The hosted lab has its own instructions. Run the solutions in order here, then finish with Cleanup.

Draft each solution first. Predict what changes in the template, replica count and history. Compare your commands with the closed solution before running it. Stop on unexpected errors.

### Setup

Use `lab` in place of `kubectl` to target only the new cluster. `ready NAME` waits up to two minutes for a Deployment rollout. Keep this shell for recovery.

```bash
lab() {
  [[ -n ${dep_dir:-} && -n ${dep_node:-} && -f $dep_dir/config ]] || { echo "Run Setup first." >&2; return 1; }
  command kubectl --kubeconfig "$dep_dir/config" --cache-dir "$dep_dir/cache" \
    --context "kind-$dep_name" -n ckad-deployments "$@"
}
ready() { lab rollout status "deployment/$1" --timeout=120s; }
read_history() {
  local rows
  if ! rows=$(lab rollout history "deployment/$1") || ! grep -Eq '^[0-9]+[[:space:]]' <<<"$rows"; then
    echo "Cannot verify history for $1. Stop and retry the read." >&2
    return 1
  fi
  printf '%s\n' "$rows"
}
compare_history() {
  if [[ -z $1 || -z $2 ]]; then
    echo "Missing history. Comparison skipped." >&2
    return 1
  fi
  printf '%s\n' "$1" "$2"
  if [[ $1 != "$2" ]]; then
    echo "History changed. Inspect the revisions." >&2
    return 1
  fi
  echo "History unchanged."
}
start_lab() {
  [[ ! -v dep_dir ]] || { echo "Lab recorded in this shell. Run cleanup_lab first." >&2; return 1; }
  dep_daemon=$(docker info --format '{{.ID}}') && [[ -n $dep_daemon ]] || { echo "Cannot identify Docker daemon." >&2; return 1; }
  dep_dir=$(mktemp -d /tmp/ckad-dep.XXXXXXXX) || { unset dep_dir; echo "Cannot create private directory." >&2; return 1; }
  dep_name=dep-$(printf %s "${dep_dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  unset dep_node
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$dep_name" --kubeconfig "$dep_dir/config" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || { echo "Start failed. Stop and run cleanup_lab." >&2; return 1; }
  dep_node=$(docker inspect --format '{{.Id}}' "$dep_name-control-plane") && [[ -n $dep_node ]] || { unset dep_node; echo "Cannot identify node. See recovery below." >&2; return 1; }
  lab create namespace ckad-deployments && lab version || { echo "Namespace or API check failed. Run cleanup_lab." >&2; return 1; }
}
cleanup_lab() {
  [[ -v dep_dir ]] || { echo "Nothing left to clean up."; return 0; }
  local names cluster
  if [[ ! $dep_dir =~ ^/tmp/ckad-dep\.[[:alnum:]]{8}$ ]]; then
    echo "Unexpected lab directory. Nothing removed." >&2; return 1
  fi
  cluster=dep-$(printf %s "${dep_dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  [[ $dep_name == "$cluster" ]] || { echo "Cluster name changed. Nothing removed." >&2; return 1; }
  if [[ -z $dep_daemon || $(docker info --format '{{.ID}}') != "$dep_daemon" ]]; then
    echo "Reconnect to the original Docker daemon." >&2; return 1
  fi
  names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || { echo "Cannot list clusters. Retry cleanup." >&2; return 1; }
  if grep -Fxq "$dep_name" <<<"$names"; then
    [[ -n ${dep_node:-} && $(docker inspect --format '{{.Id}}' "$dep_name-control-plane") == "$dep_node" ]] || { echo "No matching node ID. Nothing removed. See recovery below." >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$dep_dir/config" || { echo "Deletion failed. Retry cleanup." >&2; return 1; }
    names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) && ! grep -Fxq "$cluster" <<<"$names" || { echo "Cannot confirm deletion. Retry cleanup." >&2; return 1; }
  fi
  local file
  for file in config config.lock cache; do
    [[ ! -e $dep_dir/$file ]] || rm -r -- "$dep_dir/$file" || { echo "Cannot remove lab file $file." >&2; return 1; }
  done
  rmdir -- "$dep_dir" || { echo "Check for other files, move them out and retry." >&2; return 1; }
  echo "Cleaned up $dep_name"
  unset dep_dir dep_name dep_daemon dep_node
}
start_lab
```

If setup fails, run `cleanup_lab` in this shell. If no cluster remains, cleanup removes the lab files and the empty directory. A surviving cluster without a recorded node ID requires manual verification. Inspect `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` on the original daemon. Leave a name collision alone. Only if you confirm this run created the node, record it with `dep_node=$(docker inspect --format '{{.Id}}' "$dep_name-control-plane")` and retry cleanup.

### Task 1: Create and Scale

Create `webapp` with two `nginx:1.30.9-alpine` replicas. Scale to five. Check readiness and compare history.

`read_history` requires a successful command and at least one numbered revision. If a read fails, stop and retry it before continuing. If you already scaled without a baseline, repeat the task from a fresh setup. Two empty results tell you nothing about revisions.

<details>
<summary>Task 1 solution</summary>

```bash
lab create deployment webapp --image=nginx:1.30.9-alpine --replicas=2
ready webapp
lab get deployment webapp
before=$(read_history webapp)
lab scale deployment webapp --replicas=5
ready webapp
lab get deployment webapp
lab get pods -l app=webapp
after=$(read_history webapp)
compare_history "$before" "$after"
```

Expect `2/2` then `5/5`. Scaling changes `spec.replicas` and leaves revision 1 intact. Check the template label `app: webapp` if Pods are missing.
</details>

### Task 2: Rolling Update

Update `webapp` to `nginx:1.31.11-alpine`, then `nginx:1.31.11`. Wait after each update. Match each revision to its image.

<details>
<summary>Task 2 solution</summary>

```bash
lab set image deployment/webapp nginx=nginx:1.31.11-alpine
ready webapp
lab rollout history deployment/webapp
lab set image deployment/webapp nginx=nginx:1.31.11
ready webapp
lab rollout history deployment/webapp
lab rollout history deployment/webapp --revision=1
lab rollout history deployment/webapp --revision=2
lab rollout history deployment/webapp --revision=3
```

Expect revisions 1, 2 and 3. Check the container name `nginx` if the update fails. The history entries describe templates. The waits check rollout completion.
</details>

### Task 3: Rollback

Restore the previous template, then restore the original one by number. Check history and the image after each undo.

<details>
<summary>Task 3 solution</summary>

```bash
lab rollout undo deployment/webapp
ready webapp
lab describe deployment webapp | grep Image
lab rollout history deployment/webapp
lab rollout history deployment/webapp --revision=1
lab rollout undo deployment/webapp --to-revision=1
ready webapp
lab describe deployment webapp | grep Image
lab rollout history deployment/webapp
```

The previous image returns at revision 4. Revision 1 is still available for the second undo. Expect the original image at revision 5. Recheck history before choosing a number because a reused set can lose its old number.
</details>

### Task 4: Pause and Batch Changes

Batch an image change to `nginx:1.31.11-alpine` and a memory limit of `128Mi`. Show how many revisions the edits produced and inspect both fields.

<details>
<summary>Task 4 solution</summary>

```bash
before=$(read_history webapp)
lab rollout pause deployment/webapp
lab set resources deployment/webapp -c nginx --limits=memory=128Mi
lab set image deployment/webapp nginx=nginx:1.31.11-alpine
paused=$(read_history webapp)
compare_history "$before" "$paused"
lab rollout resume deployment/webapp
ready webapp
lab rollout history deployment/webapp
lab rollout history deployment/webapp --revision=6
```

Set the limit first. Changing only the image would match an earlier template, so the controller could renumber that set even while paused. Here the latest revision stays at 5 until resume. Inspect revision 6 for both changes.
</details>

### Task 5: Rolling Restart

Replace the Pods without changing the image reference. Compare the sets and identify the replacement Pods.

<details>
<summary>Task 5 solution</summary>

```bash
lab get pods -l app=webapp
lab rollout restart deployment/webapp
ready webapp
lab get rs -l app=webapp
lab get pods -l app=webapp
lab rollout history deployment/webapp --revision=7
```

The timestamp annotation changes the template. Expect five Pods from the new set and the same image reference. Old Pods may still be terminating. A restart can reload startup configuration, including ConfigMap environment variables.
</details>

### Task 6: Cleanup

Delete `webapp` and verify its removal. Keep the namespace for the drills.

<details>
<summary>Task 6 solution</summary>

```bash
lab delete deployment webapp --cascade=foreground --ignore-not-found
lab get deployments,rs,pods -l app=webapp
```

Expect no matching resources. Foreground deletion waits for blocking dependents. The namespace remains live for practice.
</details>

### Timed Practice Drills

Use the same cluster. Solve each drill before opening its solution. Wait for each rollout and remove the drill resources before moving on.

### Drill 1: Basic Deployment (Target: 2 minutes)

Create `drill1` with three `nginx:1.30.9-alpine` replicas, then scale to five. Verify both counts.

<details>
<summary>Drill 1 solution</summary>

```bash
lab create deployment drill1 --image=nginx:1.30.9-alpine --replicas=3
ready drill1
lab get deployment drill1
lab scale deployment drill1 --replicas=5
ready drill1
lab get deployment drill1
lab delete deployment drill1
```

Look for `3/3` then `5/5` in READY.
</details>

### Drill 2: Image Update (Target: 3 minutes)

Create `drill2` with `nginx:1.30.9-alpine`. Update to `nginx:1.31.11-alpine` and verify the image.

<details>
<summary>Drill 2 solution</summary>

```bash
lab create deployment drill2 --image=nginx:1.30.9-alpine
ready drill2
lab set image deployment/drill2 nginx=nginx:1.31.11-alpine
ready drill2
lab describe deployment drill2 | grep Image
lab delete deployment drill2
```
</details>

### Drill 3: Rollback (Target: 3 minutes)

Run the image sequence from Tasks 1 and 2 on `drill3`. Find and restore the original revision.

<details>
<summary>Drill 3 solution</summary>

```bash
lab create deployment drill3 --image=nginx:1.30.9-alpine
ready drill3
lab set image deployment/drill3 nginx=nginx:1.31.11-alpine
ready drill3
lab set image deployment/drill3 nginx=nginx:1.31.11
ready drill3
lab rollout history deployment/drill3
lab rollout history deployment/drill3 --revision=1
lab rollout undo deployment/drill3 --to-revision=1
ready drill3
lab describe deployment drill3 | grep Image
lab delete deployment drill3
```

Expect `nginx:1.30.9-alpine` after undo.
</details>

### Drill 4: Rolling Update Settings (Target: 4 minutes)

Run four replicas of `drill4` with one surge, zero unavailable and five seconds of sustained readiness. Use the images from Drill 2. Predict the replica budget and explain why the visible Pod count can exceed it.

To inspect the first surge at your own pace, give only the new Pods a [required ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions). The new container cannot start until you create it. Wait for the new Pod to exist, then read both ReplicaSets before releasing the rollout.

<details>
<summary>Drill 4 solution</summary>

```bash
lab apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: drill4
spec:
  minReadySeconds: 5
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: drill4
  template:
    metadata:
      labels:
        app: drill4
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.9-alpine
EOF

ready drill4
lab patch deployment drill4 -p '
spec:
  template:
    metadata:
      labels:
        release: next
    spec:
      containers:
      - name: nginx
        image: nginx:1.31.11-alpine
        envFrom:
        - configMapRef:
            name: drill4'
lab wait --for=create pod -l app=drill4,release=next --timeout=60s
lab get rs -l app=drill4 -o 'custom-columns=SET:.metadata.name,DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas,IMAGE:.spec.template.spec.containers[0].image'
lab get deployment drill4
lab create configmap drill4 --from-literal=RELEASE=next
ready drill4
lab get deployment drill4
lab delete deployment/drill4 configmap/drill4
```

Before creating the ConfigMap, look for four desired and four available on the old image, one desired and none available on the new image. The extra replica uses the surge budget. With zero unavailable, the controller keeps the four healthy old replicas until a replacement has stayed Ready for five seconds. Terminating Pods can add to the visible count. After the rollout, check for four updated and four available replicas.
</details>

### Drill 5: Pause and Resume (Target: 3 minutes)

Create `drill5` with the initial image from Drill 2. Batch the same update with a CPU request of `100m`. Prove both changes took one revision.

<details>
<summary>Drill 5 solution</summary>

```bash
lab create deployment drill5 --image=nginx:1.30.9-alpine
ready drill5
before=$(read_history drill5)
lab rollout pause deployment/drill5
lab set image deployment/drill5 nginx=nginx:1.31.11-alpine
lab set resources deployment/drill5 -c nginx --requests=cpu=100m
lab get deployment drill5 -o jsonpath='{.spec.paused}{"\n"}'
paused=$(read_history drill5)
compare_history "$before" "$paused"
lab rollout resume deployment/drill5
ready drill5
lab rollout history deployment/drill5
lab rollout history deployment/drill5 --revision=2
lab delete deployment drill5
```

Expect `true` and only revision 1 while paused. After resume, revision 2 should contain both changes.
</details>

### Drill 6: Complete Deployment Scenario (Target: 6 minutes)

Expose three `production` replicas of `nginx:1.30.9-alpine` on port 80. Test the Service from a client Pod. Set a 25-second progress deadline and deploy `registry.invalid/nginx:broken`. Predict what ends a two-minute wait. Diagnose the failure, undo and test again.

<details>
<summary>Drill 6 solution</summary>

```bash
lab create deployment production --image=nginx:1.30.9-alpine --replicas=3
ready production
lab expose deployment production --port=80
lab run client --image=nginx:1.30.9-alpine --restart=Never
lab wait pod/client --for=condition=Ready --timeout=120s
lab get endpointslices -l kubernetes.io/service-name=production
lab exec client -- wget -T 5 -qO- http://production/ | grep -F 'Welcome to nginx!'
lab patch deployment production -p '{"spec":{"progressDeadlineSeconds":25,"template":{"spec":{"containers":[{"name":"nginx","image":"registry.invalid/nginx:broken"}]}}}}'
if result=$(ready production 2>&1) || [[ $result != *'exceeded its progress deadline'* ]]; then
  echo "Unexpected rollout result: $result" >&2
  false
else
  echo "$result"
fi
lab get deployment production -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}'
lab get rs -l app=production
lab get pods -l app=production
lab describe pods -l app=production --show-events=true
lab rollout history deployment/production
lab rollout undo deployment/production
ready production
lab describe deployment production | grep Image
lab get deployment production
lab get endpointslices -l kubernetes.io/service-name=production
lab exec client -- wget -T 5 -qO- http://production/ | grep -F 'Welcome to nginx!'
lab delete pod client
lab delete service production
lab delete deployment production --cascade=foreground
```

Look for `Progressing False ProgressDeadlineExceeded` and failed pull events. Use `--show-events=true` because `describe` hides events by default when the selector matches multiple Pods. A client timeout alone would only tell you the wait ended. Confirm that the original image and three Ready replicas return. Check for the nginx welcome message through the Service both times.
</details>

### Cleanup

Remove the private cluster and its directory. Repeat cleanup to confirm it has nothing left to remove.

<details>
<summary>Cleanup solution</summary>

```bash
cleanup_lab
cleanup_lab
```

Expect `Nothing left to clean up.` on the second call.
</details>

### Success Criteria

- [ ] Implement a Deployment manifest or command that creates a stateless application with the intended replica count.
- [ ] Scale a Deployment up and verify the Deployment and Pods show the desired count.
- [ ] Configure a rolling update with image changes and explain the effect of `maxSurge` and `maxUnavailable`.
- [ ] Diagnose a stalled rollout by reading Deployment conditions, ReplicaSets, Pod status, and events.
- [ ] Evaluate whether pause, resume, rollback, restart, or recreate is the right release action for a given situation.
- [ ] Clean up the Deployment, Service, and namespace resources created during the exercise.

## Learner check

After Task 5, explain why `kubectl rollout restart deployment/webapp` can replace Pods even though the image tag stayed the same. What would you check if the restart stalled halfway?

<details>
<summary>Check your reasoning</summary>

Restart changes the Pod template annotation. Check history for the new revision, then compare ReplicaSets and inspect Pod readiness and events for a scheduling or startup problem.
</details>

## Sources

- [Kubernetes Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Run a Stateless Application Using a Deployment](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/run-stateless-application-deployment/)
- [Declarative Management of Kubernetes Objects](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)
- [kubectl create deployment reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/)
- [kubectl scale reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)
- [kubectl rollout reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/)
- [kubectl set image reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/)
- [Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/)
- [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Kubernetes StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/)
- [Deployment status and conditions](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L529-L589)
- [HorizontalPodAutoscaler maintenance mode](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation)
- [Debug Services and EndpointSlices](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)
- [Resource quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)
- [Container restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts)
- [ConfigMap updates](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)
- [Events](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/event-v1/)
- [Rollback target selection](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L220-L252)
- [Restart annotation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectrestarter.go#L47-L54)

## Next Module

[Module 2.2: Helm Package Manager](../module-2.2-helm/) - Deploy and manage applications with Helm charts.
