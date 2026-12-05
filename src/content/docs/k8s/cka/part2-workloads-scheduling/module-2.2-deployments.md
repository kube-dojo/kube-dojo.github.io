---
revision_pending: false
title: "Module 2.2: Deployments & ReplicaSets"
slug: k8s/cka/part2-workloads-scheduling/module-2.2-deployments
sidebar:
  order: 3
lab:
  id: cka-2.2-deployments
  url: https://killercoda.com/kubedojo/scenario/cka-2.2-deployments
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Core exam topic
>
> **Time to Complete**: 45-55 minutes for the reading; allow about 40 minutes more for the hands-on exercise. Both are unmeasured planning estimates; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 2.1 (Pods)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Implement** Kubernetes Deployments with matching selectors, Pod templates, replica counts, resource requests, and rolling update strategy settings.
- **Diagnose** stuck rollouts by following Deployment conditions, ReplicaSet status, Pod events, readiness failures, and image pull errors.
- **Perform** scaling, image updates, pause and resume workflows, rollback, and rollout history inspection under CKA time pressure.
- **Evaluate** when to choose RollingUpdate versus Recreate based on availability needs, version compatibility, and resource trade-offs.

## Why This Module Matters

Hypothetical scenario: your team has a small web API running as three healthy Pods, and a new image tag needs to reach users without dropping every request in flight. If you replace those Pods by hand, you become the controller, which means you must notice crashes, decide when enough new Pods are ready, and remember exactly how to return to the old image when the release fails. A Deployment exists so that this operational loop becomes declarative: you describe the desired Pod template and replica count, then Kubernetes continuously reconciles the real cluster toward that desired state.

Deployments are the standard controller for stateless application workloads because they sit above Pods and ReplicaSets. You still care about Pods, because Pods are where containers run and where logs, probes, and events reveal failure. You usually avoid creating ReplicaSets directly, because a Deployment adds rollout history, rolling updates, rollback, pause and resume behavior, and strategy controls such as `maxSurge` and `maxUnavailable`. Practise these ideas as short hands-on tasks: create a Deployment quickly, scale it, update an image, inspect the rollout, diagnose why it is stuck, and recover without guessing.

The CKA exam environment runs Kubernetes {{exam-version cka}}. Run the standalone examples in your practice context and namespace. Choose one way to create a Deployment with a given name before trying the inspection and update commands. The hands-on exercise sets the context and namespace explicitly.

## Deployment Ownership: Desired State With Delegation

A Deployment is a desired-state object that manages ReplicaSets, and each ReplicaSet manages Pods that match its selector. That hierarchy is important because you rarely fix a Deployment problem by editing the lowest layer first. The Deployment owns the rollout strategy and the Pod template, the ReplicaSet owns the count of matching Pods for one exact template hash, and the Pod exposes the runtime evidence through phase, container status, events, logs, and probe results. If you skip straight to a Pod without checking the owning ReplicaSet or Deployment condition, you may fix a symptom while the controller immediately recreates the same broken state.

```mermaid
flowchart TD
    subgraph Hierarchy [Deployment Hierarchy]
        direction TB
        D["Deployment<br/>- Desired state (replicas, image, strategy)<br/>- Manages ReplicaSets"]
        RS["ReplicaSet<br/>- Ensures N replicas running<br/>- Creates/deletes pods to match desired count"]

        P1["Pod 1"]
        P2["Pod 2"]
        P3["Pod 3"]
        PN["Pod N"]

        D -- "creates & manages" --> RS
        RS -- "creates & manages" --> P1
        RS -- "creates & manages" --> P2
        RS -- "creates & manages" --> P3
        RS -- "creates & manages" --> PN
    end
```

The practical consequence is that each layer has a different kind of truth. The Deployment tells you whether the rollout is progressing and how many replicas should exist. The ReplicaSet tells you whether a specific Pod template hash is being scaled up or down. The Pod tells you whether containers are actually scheduled, pulled, started, restarted, and marked Ready.

| Feature | ReplicaSet | Deployment |
|---------|------------|------------|
| Maintain replica count | Yes | Yes |
| Rolling updates | No | Yes |
| Rollback with `kubectl rollout undo` | No | Yes |
| Revision history with `kubectl rollout history` | No | Yes |
| Pause and resume with `kubectl rollout pause` and `resume` | No | Yes |

`kubectl rollout` accepts Deployments, DaemonSets and StatefulSets, not ReplicaSets, and only Deployments support being paused. The ReplicaSet spec has no strategy, revision history limit or paused field.

For most application workloads, prefer Deployments over direct ReplicaSet management. ReplicaSets are still real controller objects, but directly scaling a ReplicaSet that belongs to a Deployment fights the parent controller. The Deployment will continue reconciling its declared replica count and rollout state, so manual child edits are fragile. Create a ReplicaSet directly only in uncommon cases where you deliberately do not want Deployment rollout behavior.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: nginx-deployment
  labels:
    app: nginx
spec:
  replicas: 3                    # Desired pod count
  selector:                      # How to find pods to manage
    matchLabels:
      app: nginx
  template:                      # Pod template
    metadata:
      labels:
        app: nginx               # Must match selector
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.8
        ports:
        - containerPort: 80
```

The selector must match the Pod template's labels. The API server rejects a mismatch, and an `apps/v1` Deployment's selector is immutable after creation. Give controllers distinct selectors. A ReplicaSet can adopt matching Pods that lack a controller owner reference, so overlapping selectors can lead to competing claims.

```bash
# Create deployment (choose one create example)
kubectl create deployment nginx --image=nginx:1.30.8

# Create with specific replicas
kubectl create deployment nginx --image=nginx:1.30.8 --replicas=3

# Create with port
kubectl create deployment nginx --image=nginx:1.30.8 --port=80

# Generate YAML (essential for exam!)
kubectl create deployment nginx --image=nginx:1.30.8 --replicas=3 --dry-run=client -o yaml > deploy.yaml
```

Imperative creation is useful under exam pressure because it gives you a valid object quickly, especially when paired with `--dry-run=client -o yaml`. The command is not a substitute for understanding the YAML; it is a fast way to generate a syntactically correct starting point. In the exam, generating YAML lets you add strategy, resources, labels, and annotations without writing every field from memory.

```yaml
# nginx-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: nginx
spec:
  replicas: 3
  selector:
    matchLabels:
      app: nginx
  template:
    metadata:
      labels:
        app: nginx
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.8
        ports:
        - containerPort: 80
        resources:
          requests:
            cpu: 100m
            memory: 128Mi
          limits:
            cpu: 200m
            memory: 256Mi
```

```bash
kubectl apply -f nginx-deployment.yaml
```

The scheduler uses requests when deciding whether a Pod fits on a node. CPU limits can throttle execution. A container that exceeds its memory limit can be killed by the kernel.

```bash
# List deployments
kubectl get deployments
kubectl get deploy          # Short form

# Detailed view
kubectl get deploy -o wide

# Describe deployment
kubectl describe deployment nginx

# Get deployment YAML
kubectl get deployment nginx -o yaml

# Check rollout status
kubectl rollout status deployment/nginx
```

Use `kubectl get` to answer "what is the current summary?" and `kubectl describe` to answer "what did the controllers report while reconciling?" The `rollout status` command is especially valuable because it waits for the latest rollout to complete and returns a nonzero exit status if the wait fails.

**Pause and predict:** you update a Deployment's image and run `kubectl rollout status`. The new image pulls successfully, but the new Pods' readiness probe never passes. What do the Deployment's `UP-TO-DATE` and `AVAILABLE` counts show, and when does the wait end?

<details>
<summary>Check your prediction</summary>

`UP-TO-DATE` counts the new Pods as the controller creates them, but those Pods never add to `AVAILABLE`, because a Pod counts as available only after it is Ready for `minReadySeconds`. Old Pods that the update strategy keeps running still count as available. `rollout status` keeps waiting. It exits nonzero when its own timeout expires or when the controller reports that the rollout exceeded its progress deadline.

</details>

## ReplicaSets Under the Hood

The Deployment controller looks for a ReplicaSet with the same Pod template and creates one when it finds no match. It adds a `pod-template-hash` label to the ReplicaSet selector and template so Pods from different templates remain distinct. The ReplicaSet name includes the hash. Scaling leaves the template unchanged. Restoring a retained template, for example with rollback, can reuse its ReplicaSet.

```bash
kubectl get rs -l app=nginx -o 'custom-columns=NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].name,DESIRED:.spec.replicas,READY:.status.readyReplicas'
kubectl get pods -l app=nginx -o 'custom-columns=NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].name'
```

The example name below shows the shape. Read the actual hash from your cluster.

```text
nginx-5d5dd5d5fb
^     ^
|     |
|     +-- Hash of pod template
|
+-- Deployment name
```

**Pause and predict:** if a Deployment image changes twice, what should happen to the old ReplicaSets, and why would Kubernetes keep them with zero replicas instead of deleting them immediately?

<details>
<summary>Check your prediction</summary>

The hash is what allows Kubernetes to keep multiple rollout revisions side by side without confusing their Pods. After a successful rollout, old ReplicaSets stay at zero replicas so rollback can scale a retained ReplicaSet back up immediately. During a rolling update, the old ReplicaSet might still have some ready Pods while the new ReplicaSet is gradually scaled up. During a rollback, Kubernetes does not rebuild the old Pod template from your memory; it scales a retained old ReplicaSet back up and scales the failed one down. If revision history is pruned too aggressively, that recovery path becomes less useful.

</details>

Change the object that owns the desired state. `kubectl scale deployment nginx --replicas=5` changes the parent spec. A manual scale of its child ReplicaSet can be overwritten by reconciliation.

## Scaling and Editing Without Losing the Controller Model

Scaling changes how many Pods of the current template should run; it does not mean a new software version is being released. That is why scaling usually affects the current ReplicaSet rather than creating another one. When a Deployment has one stable ReplicaSet and you scale from three replicas to five, the ReplicaSet controller creates two more Pods with the same template hash. When you scale down, it deletes Pods while preserving the desired count in the Deployment spec.

```bash
# Scale to specific replicas
kubectl scale deployment nginx --replicas=5

# Scale to zero (stop all pods)
kubectl scale deployment nginx --replicas=0

# Scale multiple deployments
kubectl scale --replicas=3 deployment/nginx deployment/webapp
```

Scaling to zero is a useful maintenance tool, but it is not the same thing as deleting the Deployment. The object, selector, rollout history, annotations, and strategy remain, while the desired replica count becomes zero. That means you can scale back up without recreating the spec. It also means Services and other objects that select the same labels may still exist even though no endpoints are available.

```bash
# Edit deployment directly (interactive)
# kubectl edit deployment nginx
# Change spec.replicas and save

# Or patch non-interactively
kubectl patch deployment nginx -p '{"spec":{"replicas":5}}'
```

Interactive editing is quick, but it carries a risk: you may change the wrong field or leave invalid YAML. A patch is better for repeatable lab instructions because it expresses one narrow change. In production workflows, declarative files and code review are usually safer than ad hoc edits. Under time pressure, know all three paths and choose the fastest one that remains understandable.

```bash
# View pods scale (use -w in exam to watch continuously)
kubectl get pods

# Check deployment status
kubectl get deployment nginx

# Detailed status
kubectl rollout status deployment/nginx
```

When checking a scale operation, compare the Deployment summary to the Pods rather than trusting one command alone. `READY` shows the ready count over the desired count, and `UP-TO-DATE` shows how many replicas match the current template. `AVAILABLE` counts Pods that have been Ready for at least `minReadySeconds`, which defaults to zero. If `UP-TO-DATE` is correct but `AVAILABLE` is low, the controller created the right template but the Pods are not becoming available. That observation sends you toward readiness probes, image pulls, events, resource pressure, or application startup.

## Rolling Updates and Rollbacks

A rolling update replaces the Pods gradually when the template changes. `RollingUpdate` is the default strategy. `maxSurge` limits how many extra non-terminating replicas the controller can target, and `maxUnavailable` sets how much availability the controller may give up during the rollout. Both default to `25%`. The controller rounds surge up and unavailability down. At three desired replicas, the defaults resolve to one extra replica and zero unavailable replicas.

**Pause and predict:** you have four ready replicas, `maxSurge: 1`, and `maxUnavailable: 0`. The first new Pod never becomes Ready. How many non-terminating Pods can the controller target, and what happens to the four old Pods?

<details>
<summary>Check your prediction</summary>

The controller can target five non-terminating Pods and keeps the four available old replicas while the replacement fails to become available. Terminating Pods can still consume resources until their grace periods end, so the total Pod count can exceed the surge calculation during a rollout.

</details>

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: nginx
spec:
  replicas: 4
  strategy:
    type: RollingUpdate           # Default strategy
    rollingUpdate:
      maxSurge: 1                 # Max pods over desired during update
      maxUnavailable: 1           # Max pods unavailable during update
  selector:
    matchLabels:
      app: nginx
  template:
    metadata:
      labels:
        app: nginx
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.8
```

Percentages follow the desired replica count as it changes. Use explicit counts when you need an exact budget for a small workload. If valid settings resolve to zero for both, the controller resolves unavailability to one so the update can progress. The following diagram shows one possible sequence with four desired replicas, when both new Pods of the first pair become ready together. Each step shows the Pods the ReplicaSets want. Terminating Pods are not drawn; they can still use resources until they exit.

```mermaid
flowchart TD
    subgraph RU [Rolling Update: maxSurge=1, maxUnavailable=1, Desired=4]
        direction TB
        S1["Step 1: Old ReplicaSet 4, new 0. Four Pods available<br/>[v1] [v1] [v1] [v1]"]
        S2["Step 2: New scaled to 1. Total 5 = 4 + maxSurge<br/>[v1] [v1] [v1] [v1] [v2-creating]"]
        S3["Step 3: Old scaled to 3 before v2 is ready. 3 available = 4 - maxUnavailable<br/>[v1] [v1] [v1] [v2-creating]"]
        S4["Step 4: New scaled to 2. Total 5 again; old waits for available v2 Pods<br/>[v1] [v1] [v1] [v2-creating] [v2-creating]"]
        S5["Step 5: Old 3 and new 2 ready, so 5 available. Old scaled to 1, then new scaled to 4<br/>Wanted after both: [v1] [v2] [v2] [v2-creating] [v2-creating]"]
        S6["Step 6: New Pods ready. Old scaled to 0<br/>[v2] [v2] [v2] [v2]"]

        S1 --> S2 --> S3 --> S4 --> S5 --> S6
    end
```

Any change to the Pod template can trigger a rollout. Updating an image is the obvious case, but environment variables, resource settings, labels, annotations, probes, commands, and volume mounts are also part of the template. Changing only `spec.replicas` scales the existing template and does not create a new ReplicaSet. That difference matters when you inspect rollout history: history tracks template revisions, not every administrative change on the Deployment object.

```bash
# Update image (triggers rolling update)
kubectl set image deployment/nginx nginx=nginx:1.31.10

# Update environment variable
kubectl set env deployment/nginx ENV=production

# Update resources
kubectl set resources deployment/nginx -c nginx --limits=cpu=200m,memory=512Mi

# Edit deployment (any change to pod template triggers update)
# kubectl edit deployment nginx
# For automation, we patch an annotation:
kubectl patch deployment nginx -p '{"spec":{"template":{"metadata":{"annotations":{"update":"now"}}}}}'
```

For named releases, set `kubernetes.io/change-cause` under the Deployment's `metadata.annotations` in the same manifest or patch that changes the template. The Deployment controller copies the value to the ReplicaSet, and `kubectl rollout history` reads the value from that ReplicaSet for its `CHANGE-CAUSE` column. The ordinary update commands above do not write a new cause by default. Check the image or other template fields before choosing a revision.

```bash
# Watch rollout progress
kubectl rollout status deployment/nginx --timeout=2m

# View pods during update (in exam, use -w to watch continuously)
kubectl get pods

# View ReplicaSets (in exam, use -w to watch continuously)
kubectl get rs
```

An undo restores the selected Pod template to the Deployment. The controller can scale its retained ReplicaSet up and the failed one down. Use `--to-revision=N` to select a revision you have inspected. Without it, kubectl chooses the previous retained revision. The restored ReplicaSet becomes current and can get a higher revision number. Inspect history again after an undo if you need to choose another target.

```bash
# View history
kubectl rollout history deployment/nginx

# View specific revision
kubectl rollout history deployment/nginx --revision=2
```

```bash
# Rollback to previous version
kubectl rollout undo deployment/nginx

# Rollback to specific revision
kubectl rollout undo deployment/nginx --to-revision=2

# Verify rollback
kubectl rollout status deployment/nginx --timeout=2m
kubectl get deployment nginx -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
```

```mermaid
flowchart TD
    subgraph RB [Rollback Process]
        direction TB
        subgraph Before [Before Rollback]
            direction TB
            RS1_B["ReplicaSet v1 (replicas: 0) <- old version"]
            RS2_B["ReplicaSet v2 (replicas: 4) <- current"]
        end

        Action["kubectl rollout undo deployment/nginx"]

        subgraph After [After Rollback]
            direction TB
            RS1_A["ReplicaSet v1 (replicas: 4) <- restored"]
            RS2_A["ReplicaSet v2 (replicas: 0) <- scaled down"]
        end

        Before --> Action --> After
    end
```

The default `revisionHistoryLimit` is ten old ReplicaSets. Cleanup of old ReplicaSets starts once a Deployment reaches a complete state, so failed or incomplete rollouts can temporarily leave more. Setting the limit to zero prunes old ReplicaSets after completion and removes those rollback targets.

Hypothetical scenario: after a bad image stalls a release, you can undo to a known template. If that release also migrated a database, check that the old application can still read the new schema. Undoing the Deployment cannot revert the migration.

## Pause, Resume, and Strategy Choice

Pausing lets you save Pod template edits while deferring their rollout. Existing ReplicaSets can still replace Pods and the Deployment can still scale. The progress deadline is not evaluated while the Deployment is paused, and kubectl requires you to resume before running undo.

```bash
# Pause deployment
kubectl rollout pause deployment/nginx

# Save two changes to the template
kubectl set env deployment/nginx WORKLOAD_MODE=practice
kubectl set resources deployment/nginx -c nginx --requests=cpu=120m

# Resume - triggers single rollout with all changes
kubectl rollout resume deployment/nginx

# Watch the rollout
kubectl rollout status deployment/nginx --timeout=2m
```

Pause and resume also helps you keep history meaningful. If every small template adjustment becomes its own revision, a future rollback list can become hard to read. Batching related changes gives you one revision that represents one release intent. The trade-off is that a paused Deployment can sit in a surprising state if someone forgets to resume it, so always verify `kubectl rollout status` after resuming and check the Deployment conditions if progress does not continue.

`Recreate` scales down old ReplicaSets and waits for their old Pods to stop running before it scales up the ReplicaSet for the new template. Plan for downtime during an update. This ordering applies to template updates. If someone deletes an individual Pod, its ReplicaSet can create a replacement while the old Pod is terminating. For a strict at-most-one identity requirement, investigate StatefulSet and the application's own coordination.

| Aspect | RollingUpdate | Recreate |
|--------|---------------|----------|
| Version overlap during a template update | Expected | Old Pods stop before new ones start |
| Availability | Depends on readiness, capacity, and compatibility | Plan for downtime |
| Extra replica capacity during the update | Allowed within the surge budget | No surge |

Hypothetical scenario: a stateless API has four replicas, backward-compatible migrations, and room for one surge Pod. Choose RollingUpdate with `maxSurge: 1`, `maxUnavailable: 0`, and a readiness probe that reflects whether the API can serve requests.

## Diagnosing Stuck Rollouts

Start with the Deployment's conditions, then identify the affected ReplicaSet and inspect its Pods. The table shows what each condition can tell you.

| Condition | How to read it |
|-----------|----------------|
| `Available` | `True` means the Deployment meets its minimum availability. This may include Pods from the old ReplicaSet. |
| `Progressing` | `True` can mean the rollout is making progress or completed with reason `NewReplicaSetAvailable`. `False` with `ProgressDeadlineExceeded` means the controller reported a stall. |
| `ReplicaFailure` | A ReplicaSet reported that it failed to create or delete Pods. Insufficient quota is one cause of create failures. Read scheduling failures on Pods that were created. |

```bash
kubectl get deployment nginx -o 'jsonpath={range .status.conditions[*]}{.type}{"\t"}{.status}{"\t"}{.reason}{"\n"}{end}'
kubectl get rs -l app=nginx
kubectl get pods -l app=nginx
kubectl describe pods -l app=nginx --show-events=true
```

`kubectl describe` shows events by default for one named object. With a selector that matches several Pods it omits them unless you pass `--show-events=true`.

`spec.progressDeadlineSeconds` defaults to 600 seconds and must be greater than `minReadySeconds`. The deadline measures a lack of controller progress during an active rollout. When the controller sets `Progressing=False` with `ProgressDeadlineExceeded`, `kubectl rollout status` detects that condition and exits nonzero. Kubernetes continues reconciling and leaves the decision to repair or undo to you.

```bash
kubectl rollout status deployment/nginx --timeout=10s
```

The client can stop waiting after ten seconds even while the controller is within its progress deadline. Read the object conditions and the affected Pod status before deciding what failed. `ImagePullBackOff` points to an image pull problem. A running Pod that stays unready points to the readiness probe or application dependencies. A Pod that stays `Pending` while its events carry scheduler messages points to placement.

## Exam Troubleshooting Playbook

1. Read the Deployment in the named namespace. Compare the desired replicas, selector, strategy, image, and conditions with the task.
2. Compare the owned ReplicaSets. If the newest one wants replicas but has none available, use its `pod-template-hash` to identify its Pods. An older ReplicaSet at zero may be retained history.
3. Check Pod status and use events or logs to narrow the cause. For image pull failures, check the exact reference, credentials, and registry access. For `CrashLoopBackOff`, inspect the previous container's termination state and `kubectl logs --previous`. If a surge Pod is unschedulable, check its requests and placement constraints before changing the image.
4. Fix the setting at its owner. After a rollback, verify the restored image and available replica count. If the Deployment is healthy but requests fail, check whether the Service selector matches the Ready Pods.

## Patterns & Anti-Patterns

Deployment patterns are mostly about making controller behavior predictable. Use stable labels, versioned image references pinned by digest, and readiness probes so the controller can tell when a new Pod is actually safe to count as available. Use resource requests so scheduling failures are explicit instead of accidental. Use rollout history and change-cause annotations so a rollback target has context. These habits make both CKA tasks and real incidents easier because the cluster output tells a coherent story.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Generate YAML, then edit | CKA tasks where speed matters but strategy or resources must be customized | Starts from valid API shape and reduces indentation mistakes | Commit the final manifest in real environments |
| Read Deployment, ReplicaSet, then Pod | Any rollout that is slow, mixed, or failing | Follows ownership from intent to runtime evidence | Works even as replica counts grow because selectors narrow the view |
| Batch template changes with pause/resume | Multiple image, resource, env, or annotation updates belong to one release | Produces one rollout and one revision for related changes | Requires a resume check so the Deployment is not left paused |
| Use explicit strategy values | Small replica counts or strict availability requirements | Makes surge and unavailable behavior predictable | Needs enough cluster capacity when surge is greater than zero |

The biggest anti-pattern is fighting the controller. Manually deleting or scaling child objects can make the output look different for a moment, but the parent Deployment will continue reconciling the declared state. Another common anti-pattern is using mutable image tags such as `latest`, because a Pod template may not change even though the registry content changed. A third is treating rollback as the whole incident response, when rollback only restores a Pod template and does not undo external changes made by the application.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Scaling a Deployment-owned ReplicaSet | The Deployment reconciles over the manual child change | Scale the Deployment itself |
| Using mutable tags for releases | Rollout history cannot reliably identify the running image | Use specific version or digest references |
| Removing rollout history entirely | `rollout undo` has no useful old ReplicaSet to restore | Keep a small positive `revisionHistoryLimit` |
| Ignoring readiness | New Pods receive traffic before the app is actually ready | Add readiness probes that match real service health |

## Decision Framework

Choose the Deployment action by identifying which part of desired state changed. If only the number of identical Pods changed, scale the Deployment. If the Pod template changed, expect a rollout using a matching or newly created ReplicaSet. If the rollout harms availability or fails, inspect history and conditions before undoing. If old and new versions cannot overlap safely, choose Recreate or redesign the release so both versions can temporarily coexist.

| Situation | Primary Command or Field | First Verification | Main Risk |
|-----------|--------------------------|--------------------|-----------|
| Need more capacity | `kubectl scale deployment NAME --replicas=N` | `kubectl get deployment NAME` | Scheduler cannot place requested Pods |
| Need a new image | `kubectl set image deployment/NAME CONTAINER=IMAGE` | `kubectl rollout status deployment/NAME` | New Pods fail readiness or crash |
| Need several template edits | `kubectl rollout pause`, changes, `kubectl rollout resume` | `kubectl rollout status deployment/NAME` | Forgetting to resume |
| Need recovery | `kubectl rollout history`, then `kubectl rollout undo` | `kubectl get rs` and rollout status | Restoring a revision that is also bad |
| Versions cannot overlap | `strategy.type: Recreate` | Pod readiness after downtime | Planned outage during replacement |

```text
Start with the symptom
|
+-- Need more or fewer identical Pods? --> Scale the Deployment
|
+-- New template should roll out? ------> Use RollingUpdate unless overlap is unsafe
|                                      |
|                                      +-- Overlap unsafe? --> Recreate or redesign compatibility
|
+-- Rollout stuck or harmful? ---------> Describe Deployment, compare ReplicaSets, inspect Pods
                                       |
                                       +-- Bad new template? --> Rollout undo after checking history
```

## Did You Know?

- `kubectl rollout status` watches the latest rollout by default. If a later revision starts while it is watching, it follows that revision. Use `--revision=N` to pin the watch to a specific Deployment revision.
- A Deployment can satisfy its `Available` condition while an update is stuck. Check the rollout and the replica counts for the new template before declaring a release complete.

**Version and image snapshot, checked 2026-12-02.** Recheck upstream release notes and image manifests before reusing these version-specific details.

| Item | Verification |
|------|--------------|
| Terminating replicas | Deployment and ReplicaSet `.status.terminatingReplicas` graduated to beta in Kubernetes 1.35 and is still beta and enabled by default through `DeploymentReplicaSetTerminatingReplicas` in Kubernetes 1.37. The field counts terminating Pods. Use it to account for Pods still consuming capacity during a rollout. <!-- exam-version-literal: historical 1.35 1.37 --> |
| kubectl change recording | The tagged kubectl still wires the deprecated `--record` flag into `set image`, with recording off by default. The examples set change-cause explicitly when recording a release. |
| NGINX images | The official stable tag `nginx:1.30.8` and mainline tag `nginx:1.31.10` run the same HTTP service for this exercise. Two distinct versions make a template change observable. The exercise pins both to their published multi-platform image index digests. |
| kind and version skew | The exercise uses kind `v0.33.0` and its digest-pinned `kindest/node:v1.37.0` image. kubectl is supported within one minor of the API server. |

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Selector labels do not match template labels | The author treats labels as cosmetic metadata instead of the ownership contract | Make `spec.selector.matchLabels` and `spec.template.metadata.labels` match before applying |
| Scaling a ReplicaSet owned by a Deployment | The ReplicaSet looks like the object creating Pods, so it seems like the right target | Scale the Deployment and let it reconcile its child ReplicaSets |
| Using `latest` or another mutable image tag | The tag is convenient during testing, but rollout history becomes ambiguous | Pin release images by digest |
| Rolling back without inspecting history | Pressure makes the previous revision feel automatically safe | Run `kubectl rollout history deployment/NAME --revision=N` before targeting a revision |
| Forgetting that pause only batches template rollouts | The word "pause" sounds like it freezes all controller behavior | Resume the Deployment and verify rollout status after batched edits |
| Choosing RollingUpdate when versions cannot overlap | Teams optimize for availability before checking storage or schema compatibility | Use Recreate for true incompatibility or redesign for backward-compatible releases |
| Debugging only Pods and ignoring ReplicaSets | Pod errors are visible, but the rollout shape lives one level higher | Compare Deployment conditions, ReplicaSets, and Pods in that order |

## Quiz

<details>
<summary>Hypothetical scenario: A new API template is rolling out. Old Pods are still available, and a new Pod shows <code>CrashLoopBackOff</code>. What should you inspect before choosing a fix?</summary>

Check the Deployment's `Progressing` condition to see whether it has timed out. Use `kubectl describe pod` and `kubectl logs --previous` on the failing new Pod to investigate its last exit. If the new template caused the failures, inspect the previous revision, undo the update, and verify recovery.

</details>

<details>
<summary>A Deployment has a new ReplicaSet with <code>DESIRED</code> 1, <code>CURRENT</code> 1, and <code>READY</code> 0, while the older ReplicaSet still has ready Pods. Which objects should you inspect next, and why?</summary>

The new ReplicaSet proves that a template change triggered a rollout, but the zero ready count means the new Pods are not becoming available. Inspect the Pods created by that ReplicaSet using labels, then describe the failing Pods and read recent events. The root cause may be `ImagePullBackOff`, `CrashLoopBackOff`, failed scheduling, or readiness probes that never pass. Inspecting only the Deployment would tell you the rollout is stuck, but the Pod events explain why.

</details>

<details>
<summary>You need to change an image, an environment variable, and resource limits for one release. How do you avoid creating three separate rollout revisions?</summary>

Pause the Deployment, apply the related template changes, then resume it. While paused, the Deployment records the template edits but does not start a rollout for each edit. When you resume, Kubernetes creates one new ReplicaSet for the combined template. Always follow the resume with `kubectl rollout status deployment/NAME` so you do not leave the Deployment paused or miss a failed rollout.

</details>

<details>
<summary>Hypothetical scenario: A colleague suggests using Recreate for every workload because it is simpler than RollingUpdate. Evaluate that choice for a stateless API with readiness probes and enough spare node capacity.</summary>

Recreate is simpler, but it causes downtime because old Pods are deleted before new Pods are created. For a stateless API with readiness probes and spare capacity, RollingUpdate is usually better because it can create new Pods, wait for readiness, and then remove old Pods gradually. The added complexity is justified by the availability benefit. Recreate should be reserved for workloads where old and new versions truly cannot overlap or where downtime is explicitly acceptable.

</details>

<details>
<summary>A rollout times out in your terminal after ten seconds, but several old Pods are still serving traffic. Does the timeout mean Kubernetes deleted the Deployment or failed the whole application?</summary>

No. The timeout means the client stopped waiting for the rollout condition, not that Kubernetes deleted the Deployment. The controller may still be reconciling, and the old Pods may remain available because the rolling update strategy is protecting capacity. You should inspect the Deployment conditions, ReplicaSets, and Pods to identify the stalled step. After diagnosis, either fix the new template, adjust capacity or strategy, or roll back.

</details>

<details>
<summary>You scaled a Deployment from three replicas to five and expected a new ReplicaSet, but only the existing ReplicaSet changed size. Is that correct?</summary>

Yes, that is correct. Scaling changes `spec.replicas`, not the Pod template, so Kubernetes does not need a new template hash. The existing current ReplicaSet simply creates or deletes Pods to match the desired count. A template change, such as a new image or probe, triggers a rollout that uses a matching ReplicaSet or creates one.

</details>

<details>
<summary>You need to roll back to the version from two releases ago, but the history list is hard to interpret. What should you check before running undo?</summary>

Inspect individual revisions with `kubectl rollout history deployment/NAME --revision=N` and compare the Pod template details that matter, especially image tags, environment variables, resources, and annotations. Do not assume the revision number alone identifies a safe version, because rollback operations can create new revision numbers and old entries may be pruned. Once you identify the correct target, run `kubectl rollout undo deployment/NAME --to-revision=N`. Then verify with rollout status and the current image field.

</details>

## Hands-On Exercise

The repository's lab-proof job runs every Bash block below, in page order, on the pinned kind node image. The expected results come from the cited Kubernetes release source and documentation. Run the exercise in a disposable local kind cluster. Work in order and keep the same Bash session.

### Setup

You need a running Docker daemon on a cgroup v2 host, the kind release from the snapshot, and a kubectl client from 1.36 to 1.38. This is the one-minor skew range for the Kubernetes 1.37 node image. Setup checks the client and Docker before it creates anything. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup refuses to run over an earlier run recorded in this shell. It creates a private directory with a random suffix and uses that suffix in the cluster name. It writes the Docker daemon ID to the run's `docker-id` file before creating the cluster. The kind node image provides the pinned Kubernetes release. The kubeconfig and kubectl cache stay inside the run directory.

`dlab` targets the run's kubeconfig, context, namespace, and cache. It sets a 30-second API request timeout. The commands that watch a rollout also set a watch deadline and a request timeout long enough for that watch. `dlab_must_fail` passes only when kubectl fails and its error contains the text the task names. An `UNEXPECTED:` line or a block that stops early means you should stop and inspect the difference before continuing.

```bash
dlab() {
  command kubectl --kubeconfig "${DLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$DLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${DLAB_CLUSTER:?run the Setup block first}" --namespace deploy-lab "$@"
}
dlab_must_fail() {  # usage: dlab_must_fail '<text the error must contain>' <dlab arguments...>
  local out
  if out=$(dlab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
if [[ -n ${DLAB_CREATED:-} || -n ${DLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${DLAB_CLUSTER:-unknown}'; run Cleanup first." >&2
  false
elif ! dlab_client=$(command kubectl version --client) ||
     ! [[ $dlab_client =~ ^Client\ Version:\ v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client from 1.36 to 1.38 before running Setup.' >&2
  false
elif ! dlab_cgroup=$(docker info --format '{{.CgroupVersion}}') || [[ $dlab_cgroup != 2 ]]; then
  echo 'Start Docker on a cgroup v2 host before running Setup.' >&2
  false
elif ! DLAB_DOCKER_ID=$(docker info --format '{{.ID}}') || [[ -z $DLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; Cleanup needs it to identify this daemon.' >&2
  false
else
  DLAB_DIR=$(mktemp -d /tmp/cka-deploylab.XXXXXXXX) &&
    DLAB_CLUSTER=$(printf 'cka-deploylab-%s' "${DLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$DLAB_DOCKER_ID" > "$DLAB_DIR/docker-id" &&
    printf 'DLAB_DIR=%s\nDLAB_CLUSTER=%s\n' "$DLAB_DIR" "$DLAB_CLUSTER" &&
    if dlab_create_output=$(KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster \
      --name "$DLAB_CLUSTER" --kubeconfig "$DLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 2>&1); then
      printf '%s\n' "$dlab_create_output"
      DLAB_CREATED=true
      DLAB_INITIAL_IMAGE=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
      DLAB_UPDATE_IMAGE=nginx:1.31.10@sha256:a786635fd3c7b9a57ea089ab1c0713e510f3b548b65fe699ce3d59e4a926b37e
      DLAB_BAD_IMAGE=registry.invalid/nginx:never-published
      dlab create namespace deploy-lab && dlab version
    else
      printf '%s\n' "$dlab_create_output" >&2
      if [[ $dlab_create_output == *'node(s) already exist for a cluster with the name'* ]]; then
        echo 'A cluster with this name already existed. Leaving it alone.' >&2
        rm -f -- "$DLAB_DIR/docker-id" && rmdir -- "$DLAB_DIR" &&
          unset DLAB_DIR DLAB_CLUSTER DLAB_DOCKER_ID ||
          { printf '%s\n' "$DLAB_DOCKER_ID" > "$DLAB_DIR/docker-id"; false; }
      elif ! dlab_daemon=$(docker info --format '{{.ID}}') || [[ $dlab_daemon != "$DLAB_DOCKER_ID" ]] ||
           ! dlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm the cluster list on the Setup daemon. Kept $DLAB_DIR." >&2
      elif grep -qx -- "$DLAB_CLUSTER" <<<"$dlab_clusters"; then
        DLAB_CREATED=true
        echo 'The failed create left a cluster. Run Cleanup.' >&2
      else
        rm -rf -- "$DLAB_DIR/cache" &&
          rm -f -- "$DLAB_DIR/kubeconfig" "$DLAB_DIR/kubeconfig.lock" "$DLAB_DIR/docker-id" &&
          rmdir -- "$DLAB_DIR" && unset DLAB_DIR DLAB_CLUSTER DLAB_DOCKER_ID ||
          { printf '%s\n' "$DLAB_DOCKER_ID" > "$DLAB_DIR/docker-id"; false; }
      fi
      false
    fi
fi
```

Continue when Setup reports `namespace/deploy-lab created` and `dlab version` shows server `v1.37.0`. If kind fails, stop and find the case that applies:

- A name clash leaves the existing cluster alone.
- Other failures can leave a cluster or a partial kubeconfig. If Setup could not list clusters, keep the directory and use the recovery instructions in Cleanup once the Setup daemon is reachable.
- If kind succeeded but namespace creation or version inspection failed, run Cleanup before trying Setup again.
- If Setup's own removal of the empty run directory fails (`rmdir` prints the error), Setup writes the daemon record back and keeps `DLAB_DIR`, `DLAB_CLUSTER` and `DLAB_DOCKER_ID` set, so neither Setup nor Cleanup runs yet. Move out whatever the error names, then finish the removal with `kept_id=$(<"$DLAB_DIR/docker-id"); rm -f -- "$DLAB_DIR/kubeconfig" "$DLAB_DIR/kubeconfig.lock" "$DLAB_DIR/docker-id" && rmdir -- "$DLAB_DIR" && unset DLAB_DIR DLAB_CLUSTER DLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$DLAB_DIR/docker-id"; false; }`, and run Setup again. That command removes only the run directory, never a cluster, so a cluster that clashed by name stays untouched.

### How to work each task

Each task states a goal. Try it with `dlab` before you open anything. A closed hint narrows the approach, and a closed reference block holds one working solution. Then run the task's check block, whichever route you took. The checks assert the result and record shell variables that later checks use. If a check stops early or prints `UNEXPECTED:`, compare your cluster with the goal, fix the difference, and run the check again.

### Task 1: Create a Deployment

**Goal:** create a Deployment named `webapp` with three replicas of `$DLAB_INITIAL_IMAGE` in one container named `nginx`, and wait until all three replicas are available. Its default HTTP server gives both image versions the same workload to run.

<details>
<summary>Hint</summary>

`kubectl create deployment` takes the image and the replica count as flags. It names the container after the image and labels the Pods `app=webapp`. `kubectl rollout status` waits until the new Pods are available.

</details>

<details>
<summary>Reference commands</summary>

```bash
dlab create deployment webapp --image="$DLAB_INITIAL_IMAGE" --replicas=3
```

</details>

**Check:**

```bash
dlab rollout status deployment/webapp --timeout=2m --request-timeout=130s &&
  webapp_state=$(dlab get deployment webapp -o \
    'jsonpath={.spec.selector.matchLabels.app}{"|"}{.spec.template.spec.containers[*].name}{"|"}{.spec.template.spec.containers[0].image}{"|"}{.status.availableReplicas}') &&
  [[ $webapp_state == "webapp|nginx|$DLAB_INITIAL_IMAGE|3" ]] &&
  dlab get deployment webapp
```

Expect `deployment "webapp" successfully rolled out` and three available replicas. Decide which controller created the Pods before you start Task 2.

### Task 2: Verify the ownership chain

**Goal:** prove the chain with UIDs, not names or labels. The Deployment must be the controller owner of exactly one ReplicaSet, and that ReplicaSet must be the controller owner of all three Pods. The `app` label helps you find candidates. The owner references prove the chain.

<details>
<summary>Hint</summary>

Every object has a `.metadata.uid`. A controlled object names its controller in the `.metadata.ownerReferences` entry that has `controller: true`. `-o custom-columns` can print an object's UID and its controller's UID side by side.

</details>

<details>
<summary>Reference commands</summary>

```bash
dlab get deployment webapp -o 'custom-columns=DEPLOYMENT:.metadata.name,UID:.metadata.uid' &&
  dlab get rs -l app=webapp \
    -o 'custom-columns=REPLICASET:.metadata.name,UID:.metadata.uid,CONTROLLER:.metadata.ownerReferences[?(@.controller==true)].uid' &&
  dlab get pods -l app=webapp \
    -o 'custom-columns=POD:.metadata.name,CONTROLLER:.metadata.ownerReferences[?(@.controller==true)].uid'
```

</details>

**Check:**

```bash
deployment_uid=$(dlab get deployment webapp -o jsonpath='{.metadata.uid}') &&
  first_rs=$(dlab get rs -l app=webapp -o name) &&
  [[ $first_rs == replicaset.apps/webapp-* && $first_rs != *$'\n'* ]] &&
  rs_owner=$(dlab get "$first_rs" -o jsonpath='{.metadata.ownerReferences[?(@.controller==true)].uid}') &&
  rs_uid=$(dlab get "$first_rs" -o jsonpath='{.metadata.uid}') &&
  pod_owners=$(dlab get pods -l app=webapp \
    -o 'jsonpath={range .items[*]}{.metadata.ownerReferences[?(@.controller==true)].uid}{"\n"}{end}') &&
  [[ -n $deployment_uid && $rs_owner == "$deployment_uid" && -n $rs_uid ]] &&
  [[ $pod_owners == "$rs_uid"$'\n'"$rs_uid"$'\n'"$rs_uid" ]] &&
  printf 'Deployment %s owns %s, which owns all three Pods.\n' "$deployment_uid" "$first_rs"
```

Expect one ReplicaSet with the Deployment's UID as owner and all three Pods with that ReplicaSet's UID as owner. The ReplicaSet suffix varies by template. The check stores the ReplicaSet's name in `first_rs`, and Task 7 uses it.

### Task 3: Scale the Deployment

**Goal:** scale `webapp` to five replicas by changing the Deployment, not its ReplicaSet. Before you run anything, predict whether scaling creates a new ReplicaSet, and write down why.

<details>
<summary>Hint</summary>

Scaling changes `spec.replicas` on the owner. Ask whether the Pod template, and therefore its hash, changed.

</details>

<details>
<summary>Reference commands</summary>

```bash
dlab scale deployment webapp --replicas=5
```

</details>

**Check:**

```bash
dlab rollout status deployment/webapp --timeout=2m --request-timeout=130s &&
  current_rs=$(dlab get rs -l app=webapp -o name) &&
  available=$(dlab get deployment webapp -o jsonpath='{.status.availableReplicas}') &&
  [[ $current_rs == "$first_rs" && $available == 5 ]] &&
  printf '%s now has five available Pods.\n' "$current_rs"
```

Expect the same ReplicaSet and five available replicas. The template did not change, so the ReplicaSet for that template created the two extra Pods. If new Pods stay pending, check their scheduling conditions and resource requests.

### Task 4: Roll out a second image

**Goal:** change the `nginx` container's image to `$DLAB_UPDATE_IMAGE` and record the change cause `Switch NGINX image` in the same update, so that rollout history shows the cause for the new revision. Predict how many ReplicaSets the Deployment will own afterwards and what the old one's desired count will be.

<details>
<summary>Hint</summary>

The `kubernetes.io/change-cause` annotation goes under the Deployment's `metadata.annotations`, and the image goes under `spec.template`. One strategic merge patch can set both, and the controller copies the cause to the new ReplicaSet.

</details>

<details>
<summary>Reference commands</summary>

```bash
dlab patch deployment webapp --type=strategic --patch \
  "{\"metadata\":{\"annotations\":{\"kubernetes.io/change-cause\":\"Switch NGINX image\"}},\"spec\":{\"template\":{\"spec\":{\"containers\":[{\"name\":\"nginx\",\"image\":\"$DLAB_UPDATE_IMAGE\"}]}}}}"
```

</details>

**Check:** compare the ReplicaSets by owner UID, image, and desired and available counts, then read the history.

```bash
dlab rollout status deployment/webapp --timeout=2m --request-timeout=130s &&
  rows=$(dlab get rs -l app=webapp --no-headers -o \
    'custom-columns=NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].uid,IMAGE:.spec.template.spec.containers[0].image,DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas') &&
  printf '%s\n' "$rows" &&
  awk -v owner="$deployment_uid" -v old="${first_rs#*/}" -v image="$DLAB_UPDATE_IMAGE" '
    $2 == owner && $1 == old && $4 == "0" { old_scaled_down++ }
    $2 == owner && $1 != old && $3 == image && $4 == "5" && $5 == "5" { new_available++ }
    END { exit !(NR == 2 && old_scaled_down == 1 && new_available == 1) }
  ' <<<"$rows" &&
  revisions=$(dlab rollout history deployment/webapp) &&
  printf '%s\n' "$revisions" &&
  [[ $revisions == *'Switch NGINX image'* ]]
```

Expect two ReplicaSets owned by `webapp`. The old ReplicaSet's desired count is zero. The new one uses the updated image and has five available Pods. History shows `Switch NGINX image` for the second revision.

### Task 5: Diagnose a deadline and undo

**Goal:** in one update, set the image to `$DLAB_BAD_IMAGE`, record the change cause `Intentionally unpullable image`, and shorten the Deployment's progress deadline to 25 seconds. Then wait on the rollout with a two-minute client timeout. Predict which ends the wait first, the client timeout or the controller's deadline, and what exit status `rollout status` returns. Find the failing Pod and name the cause from its status and events.

The image reference uses a nonexistent tag on `registry.invalid`. The reserved `.invalid` domain cannot resolve in public DNS, so this reference cannot pull an image from a public registry.

<details>
<summary>Hint</summary>

`spec.progressDeadlineSeconds` sits beside `spec.template` in the Deployment spec. The Deployment's `Progressing` condition records the controller's verdict, and `kubectl describe pod` shows the container's waiting reason and the pull events.

</details>

<details>
<summary>Reference commands</summary>

```bash
dlab patch deployment webapp --type=strategic --patch \
  "{\"metadata\":{\"annotations\":{\"kubernetes.io/change-cause\":\"Intentionally unpullable image\"}},\"spec\":{\"progressDeadlineSeconds\":25,\"template\":{\"spec\":{\"containers\":[{\"name\":\"nginx\",\"image\":\"$DLAB_BAD_IMAGE\"}]}}}}"
```

</details>

**Check:** the wait must fail with the controller's message, and the condition must confirm it.

```bash
dlab_must_fail 'deployment "webapp" exceeded its progress deadline' \
    rollout status deployment/webapp --timeout=2m --request-timeout=130s &&
  condition=$(dlab get deployment webapp -o \
    'jsonpath={range .status.conditions[?(@.type=="Progressing")]}{.status}{"|"}{.reason}{end}') &&
  [[ $condition == 'False|ProgressDeadlineExceeded' ]] &&
  printf 'Progressing condition: %s\n' "$condition" &&
  dlab get rs -l app=webapp &&
  dlab get pods -l app=webapp &&
  dlab describe pods -l app=webapp --show-events=true
```

Expect kubectl to exit nonzero with the named progress-deadline message. The controller reports its deadline within the client's two-minute wait. The Deployment condition independently confirms the controller reported the deadline. Identify the new ReplicaSet and use the failing Pod's waiting state and events to trace the pull failure. If the client times out before the controller reports the deadline, the helper reports `UNEXPECTED:`.

**Goal:** restore the ordinary 600-second deadline, then undo to the previous retained template without naming a revision. Predict which image comes back and whether it keeps its old revision number.

<details>
<summary>Hint</summary>

Without `--to-revision`, `kubectl rollout undo` chooses the target for you. Read `kubectl rollout history` before and after the undo.

</details>

<details>
<summary>Reference commands</summary>

```bash
dlab patch deployment webapp --type=merge --patch '{"spec":{"progressDeadlineSeconds":600}}' &&
  dlab rollout history deployment/webapp &&
  dlab rollout undo deployment/webapp
```

</details>

**Check:**

```bash
dlab rollout status deployment/webapp --timeout=2m --request-timeout=130s &&
  restored=$(dlab get deployment webapp -o \
    'jsonpath={.spec.progressDeadlineSeconds}{"|"}{.spec.template.spec.containers[0].image}{"|"}{.status.availableReplicas}') &&
  [[ $restored == "600|$DLAB_UPDATE_IMAGE|5" ]] &&
  printf 'Restored %s with five available replicas.\n' "$DLAB_UPDATE_IMAGE" &&
  dlab rollout history deployment/webapp
```

Expect the second image and five available replicas again. Look for its template under a newer revision number. The failed ReplicaSet remains in history at zero desired replicas.

### Task 6: Batch two template changes

**Goal:** pause `webapp`, then make two template edits in this order: add the environment variable `WORKLOAD_MODE=practice`, then set the image back to `$DLAB_INITIAL_IMAGE`. While the Deployment is paused, confirm that its ReplicaSet list has not changed. Then resume it. Before you resume, predict how many ReplicaSets the resume adds.

First record the ReplicaSets that exist now, so the check can compare:

```bash
before_pause=$(dlab get rs -l app=webapp -o name) &&
  before_count=$(awk 'END {print NR}' <<<"$before_pause") &&
  printf '%s\n' "$before_pause"
```

<details>
<summary>Hint</summary>

`kubectl rollout pause` and `kubectl rollout resume` bracket the edits. `kubectl set env` and `kubectl set image` each change the Pod template. Compare `kubectl get rs` before you resume with the list you recorded.

</details>

<details>
<summary>Reference commands</summary>

The reference adds the variable before it changes the image. The order matters for Task 7's history, as the Task 7 hint explains.

```bash
dlab rollout pause deployment/webapp &&
  dlab set env deployment/webapp WORKLOAD_MODE=practice &&
  dlab set image deployment/webapp "nginx=$DLAB_INITIAL_IMAGE" &&
  generation=$(dlab get deployment webapp -o jsonpath='{.metadata.generation}') &&
  [[ -n $generation ]] &&
  dlab wait deployment/webapp --for="jsonpath={.status.observedGeneration}=$generation" --timeout=20s &&
  during_pause=$(dlab get rs -l app=webapp -o name) &&
  [[ $during_pause == "$before_pause" ]] &&
  dlab rollout resume deployment/webapp
```

</details>

**Check:**

```bash
dlab rollout status deployment/webapp --timeout=2m --request-timeout=130s &&
  after_resume=$(dlab get rs -l app=webapp -o name) &&
  after_count=$(awk 'END {print NR}' <<<"$after_resume") &&
  final_template=$(dlab get deployment webapp -o \
    'jsonpath={.spec.template.spec.containers[0].image}{"|"}{.spec.template.spec.containers[0].env[?(@.name=="WORKLOAD_MODE")].value}') &&
  [[ $after_count -eq $((before_count + 1)) && $final_template == "$DLAB_INITIAL_IMAGE|practice" ]] &&
  printf 'One rollout applied the image and environment changes.\n'
```

Expect one extra ReplicaSet after the resume and a completed rollout with both template changes. While the Deployment was paused, the controller recorded the edits but created no ReplicaSet for them. If the check counts two extra ReplicaSets, the Deployment was not paused when the edits landed. If the wait times out with no new replicas updated, resume the Deployment and run the check again.

### Task 7: Target a specific revision

**Goal:** restore the original template from Task 1, the initial image with no `WORKLOAD_MODE`, by naming its revision with `--to-revision`. Do not assume the number. Find which revision holds that template now, and inspect it before you undo.

<details>
<summary>Hint</summary>

Revision numbers move. An undo, or a paused edit that briefly matches a retained template, makes the controller give that template's ReplicaSet a new number. That is why Task 6 adds the variable first: setting the image back first would briefly match the original template. The ReplicaSet that Task 2 stored in `first_rs` still holds the original template, and its `deployment.kubernetes.io/revision` annotation holds its current number. `kubectl rollout history --revision=N` prints one revision's template.

</details>

<details>
<summary>Reference commands</summary>

```bash
original_revision=$(dlab get "$first_rs" \
    -o 'jsonpath={.metadata.annotations.deployment\.kubernetes\.io/revision}') &&
  [[ $original_revision =~ ^[0-9]+$ ]] &&
  revision_template=$(dlab rollout history deployment/webapp --revision="$original_revision") &&
  printf '%s\n' "$revision_template" &&
  [[ $revision_template == *"$DLAB_INITIAL_IMAGE"* && $revision_template != *WORKLOAD_MODE* ]] &&
  dlab rollout undo deployment/webapp --to-revision="$original_revision"
```

</details>

**Check:** the original ReplicaSet must be the one running all five replicas again before the Deployment is deleted.

```bash
dlab rollout status deployment/webapp --timeout=2m --request-timeout=130s &&
  original=$(dlab get deployment webapp -o \
    'jsonpath={.spec.template.spec.containers[0].image}{"|"}{.spec.template.spec.containers[0].env[?(@.name=="WORKLOAD_MODE")].value}') &&
  [[ $original == "$DLAB_INITIAL_IMAGE|" ]] &&
  first_rs_replicas=$(dlab get "$first_rs" -o jsonpath='{.spec.replicas}') &&
  [[ $first_rs_replicas == 5 ]] &&
  printf 'Restored the original template on %s.\n' "$first_rs" &&
  dlab delete deployment webapp --wait=true --timeout=20s
```

Expect the original image with no `WORKLOAD_MODE`, all five replicas on the ReplicaSet from Task 2, and deletion of `webapp`. The undo reused the retained ReplicaSet instead of creating one.

### Task 8: Set requests and a surge budget

**Goal:** create a Deployment named `budget-demo` with four replicas of `$DLAB_INITIAL_IMAGE` in one container named `nginx`. Each container requests `50m` of CPU and `32Mi` of memory. During a rolling update, the controller may add at most one extra Pod and must keep all four replicas available. Start from a generated manifest and edit it, as you would under time pressure. Wait for the rollout, then update the image to `$DLAB_UPDATE_IMAGE`.

Before you update the image, predict this case: your nodes have room for the four Pods' requests and nothing more. What happens to the update, which Pod shows the failure, and which strategy change lets it finish at the cost of one unavailable replica?

<details>
<summary>Hint</summary>

`kubectl create deployment budget-demo --image=... --replicas=4 --dry-run=client -o yaml` prints a starting manifest. Requests go under the container's `resources.requests`. The update budget goes under `spec.strategy.rollingUpdate` as `maxSurge` and `maxUnavailable`. Use counts, not percentages, so the budget is exact.

</details>

<details>
<summary>Reference commands</summary>

The reference writes the finished manifest in full.

```bash
dlab apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: budget-demo
spec:
  replicas: 4
  selector:
    matchLabels:
      app: budget-demo
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels:
        app: budget-demo
    spec:
      containers:
      - name: nginx
        image: $DLAB_INITIAL_IMAGE
        resources:
          requests:
            cpu: 50m
            memory: 32Mi
EOF
  dlab rollout status deployment/budget-demo --timeout=2m --request-timeout=130s &&
  dlab set image deployment/budget-demo "nginx=$DLAB_UPDATE_IMAGE"
```

</details>

**Check:**

```bash
dlab rollout status deployment/budget-demo --timeout=2m --request-timeout=130s &&
  budget=$(dlab get deployment budget-demo -o \
    'jsonpath={.spec.strategy.type}{"|"}{.spec.strategy.rollingUpdate.maxSurge}{"|"}{.spec.strategy.rollingUpdate.maxUnavailable}{"|"}{.spec.template.spec.containers[0].resources.requests.cpu}{"|"}{.spec.template.spec.containers[0].resources.requests.memory}{"|"}{.spec.template.spec.containers[0].image}{"|"}{.status.availableReplicas}') &&
  [[ $budget == "RollingUpdate|1|0|50m|32Mi|$DLAB_UPDATE_IMAGE|4" ]] &&
  printf 'budget-demo rolled out with requests and a one-Pod surge budget.\n' &&
  dlab delete deployment budget-demo --wait=true --timeout=20s
```

Expect the rolling update to finish with the second image, four available replicas, the two requests, and the budget of one extra Pod and zero unavailable Pods, followed by deletion of `budget-demo`.

<details>
<summary>Check your prediction about a full node</summary>

With `maxUnavailable: 0`, the controller must create the surge Pod before it removes any old Pod. The scheduler cannot fit that Pod's requests, so it stays `Pending`, and its events carry the scheduler's message about insufficient CPU or memory. The four old Pods keep serving, and the rollout makes no progress until the controller reports `ProgressDeadlineExceeded`. Kubernetes does not undo the update for you. Setting `maxSurge: 0` and `maxUnavailable: 1` lets the controller scale an old Pod down first. Once that Pod is gone, its requests no longer count against the node, and the update can proceed one Pod at a time while at least three replicas stay available. Adding capacity or lowering the requests also lets the rollout progress.

</details>

### Extra CKA Drills

**Drill 1, Recreate from a generated manifest. Goal:** generate a manifest for `recreate-demo` with two replicas of `$DLAB_INITIAL_IMAGE` and apply it. Switch its strategy to Recreate, update the image to `$DLAB_UPDATE_IMAGE`, and check the strategy, the template and the rollout.

<details>
<summary>Hint</summary>

`--dry-run=client -o yaml` generates the manifest without creating anything. Recreate rejects RollingUpdate settings, so clear `spec.strategy.rollingUpdate` in the same change. In a merge patch, setting a field to `null` removes it.

</details>

<details>
<summary>Reference commands</summary>

```bash
manifest=$(dlab create deployment recreate-demo --image="$DLAB_INITIAL_IMAGE" \
    --replicas=2 --dry-run=client -o yaml) &&
  dlab apply -f - <<<"$manifest" &&
  dlab rollout status deployment/recreate-demo --timeout=2m --request-timeout=130s &&
  dlab patch deployment recreate-demo --type=merge --patch \
    '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}' &&
  dlab set image deployment/recreate-demo "nginx=$DLAB_UPDATE_IMAGE"
```

</details>

**Check:**

```bash
dlab rollout status deployment/recreate-demo --timeout=2m --request-timeout=130s &&
  drill=$(dlab get deployment recreate-demo -o \
    'jsonpath={.spec.strategy.type}{"|"}{.spec.template.spec.containers[0].image}{"|"}{.status.availableReplicas}') &&
  [[ $drill == "Recreate|$DLAB_UPDATE_IMAGE|2" ]] &&
  dlab delete deployment recreate-demo --wait=true --timeout=20s
```

Expect `Recreate`, the second image, and two available replicas, followed by deletion of `recreate-demo`. Discuss why you would schedule a downtime window for the replacement even if this final state looks healthy.

**Drill 2, scale to zero and back. Goal:** create `scale-test` with two replicas of `$DLAB_INITIAL_IMAGE`. Scale it to zero, confirm that the Deployment and its ReplicaSet remain with zero desired replicas, then scale back to two.

<details>
<summary>Hint</summary>

Scaling to zero changes only `spec.replicas`. The Deployment, its selector and its ReplicaSet stay in place.

</details>

<details>
<summary>Reference commands</summary>

```bash
dlab create deployment scale-test --image="$DLAB_INITIAL_IMAGE" --replicas=2 &&
  dlab rollout status deployment/scale-test --timeout=2m --request-timeout=130s &&
  dlab scale deployment scale-test --replicas=0 &&
  dlab rollout status deployment/scale-test --timeout=2m --request-timeout=130s &&
  desired=$(dlab get rs -l app=scale-test -o jsonpath='{.items[*].spec.replicas}') &&
  [[ $desired == 0 ]] &&
  dlab scale deployment scale-test --replicas=2
```

</details>

**Check:**

```bash
dlab rollout status deployment/scale-test --timeout=2m --request-timeout=130s &&
  scale_rs=$(dlab get rs -l app=scale-test -o name) &&
  [[ -n $scale_rs && $scale_rs != *$'\n'* ]] &&
  available=$(dlab get deployment scale-test -o jsonpath='{.status.availableReplicas}') &&
  [[ $available == 2 ]] &&
  printf '%s restored two available replicas.\n' "$scale_rs" &&
  dlab delete deployment scale-test --wait=true --timeout=20s
```

Expect one ReplicaSet throughout, two available replicas after scaling back, and deletion of `scale-test`.

### Cleanup

Remove this run's kind cluster and its private directory. Cleanup checks the cluster name against the directory's suffix and reads the daemon ID that Setup recorded. It refuses to list or delete clusters unless Docker still answers from that daemon. It deletes through the run's kubeconfig and confirms that the cluster is absent before removing run files.

```bash
dlab_cleanup() {
  local clusters daemon recorded extra expected_cluster
  [[ ${DLAB_CREATED:-} == true && ${DLAB_DIR:-} =~ ^/tmp/cka-deploylab\.[[:alnum:]]{8}$ &&
     -d $DLAB_DIR && ! -L $DLAB_DIR && -n ${DLAB_DOCKER_ID:-} ]] || {
    echo 'This session has no confirmed run cluster. Recover the run before retrying Cleanup.' >&2
    return 1
  }
  expected_cluster=$(printf 'cka-deploylab-%s' "${DLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return
  if [[ ${DLAB_CLUSTER:-} != "$expected_cluster" ]]; then
    echo 'The cluster name does not match the run directory. Check both before retrying Cleanup.' >&2
    return 1
  fi
  if ! recorded=$(<"$DLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$DLAB_DOCKER_ID" ]]; then
    echo "The daemon record $DLAB_DIR/docker-id is missing or differs from DLAB_DOCKER_ID." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != "$recorded" ]]; then
    echo "Switch Docker back to the Setup daemon ($recorded) and run Cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DLAB_CLUSTER" --kubeconfig "$DLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters. Kept $DLAB_DIR until deletion of $DLAB_CLUSTER is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$DLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $DLAB_CLUSTER. Run Cleanup again." >&2
    return 1
  fi
  rm -rf -- "$DLAB_DIR/cache" && rm -f -- "$DLAB_DIR/kubeconfig" "$DLAB_DIR/kubeconfig.lock" || return
  if ! extra=$(find "$DLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "The cluster is gone. Move any unrelated files out of $DLAB_DIR and run Cleanup again." >&2
    return 1
  fi
  rm -f -- "$DLAB_DIR/docker-id" && rmdir -- "$DLAB_DIR" || { printf '%s\n' "$recorded" > "$DLAB_DIR/docker-id"; return 1; }
  printf 'Removed kind cluster %s and %s.\n' "$DLAB_CLUSTER" "$DLAB_DIR"
  unset DLAB_DIR DLAB_CLUSTER DLAB_CREATED DLAB_DOCKER_ID DLAB_INITIAL_IMAGE DLAB_UPDATE_IMAGE DLAB_BAD_IMAGE
  unset -f dlab dlab_must_fail
}
dlab_cleanup
```

Expect kind to report deletion of `cka-deploylab-<suffix>`, then the final `Removed kind cluster ...` line. If Cleanup stops, fix the reported cause and run the Cleanup block again. If kind reports `failed to update kubeconfig`, remove only the run kubeconfig and its lock with `rm -f -- "$DLAB_DIR/kubeconfig" "$DLAB_DIR/kubeconfig.lock"` and rerun Cleanup. kind can read a missing kubeconfig as empty. If Docker switched daemons, switch your Docker context or `DOCKER_HOST` back to the recorded daemon before rerunning Cleanup.

If you lose the Bash session, recover `DLAB_DIR` and `DLAB_CLUSTER` from the lines Setup printed. You can list candidate run directories with `ls -d /tmp/cka-deploylab.*`. The cluster name is `cka-deploylab-` plus the directory suffix in lower case.

Take the daemon ID from the run's record with `DLAB_DOCKER_ID=$(<"$DLAB_DIR/docker-id")`, never from whatever daemon Docker selects now. Do this only for a directory and cluster you recognize from this run, and leave any name clash or directory without a `docker-id` record alone.

First confirm `docker info --format '{{.ID}}'` succeeds and matches that nonempty ID. Then store the cluster listing with `dlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters)`. If the listing fails, keep the directory and retry when Docker answers.

Check the stored output with `grep -qx -- "$DLAB_CLUSTER" <<<"$dlab_clusters"`. If it lists this run's cluster, set `DLAB_CREATED=true` and rerun the Cleanup block. If the successful listing does not show the name, and you know Setup created the cluster or failed without a name clash, set `DLAB_CREATED=true` and run the same Cleanup block to clear the remaining run files. It confirms absence and uses the run's own kubeconfig even when kind has no nodes to remove.

**Success criteria**

- [ ] Create a Deployment directly and from generated YAML.
- [ ] Verify which Deployment owns a ReplicaSet and which ReplicaSet owns its Pods.
- [ ] Scale without creating a new ReplicaSet, then verify the counts after a rolling update.
- [ ] Distinguish a client wait timeout from the controller's progress deadline and restore a verified image.
- [ ] Batch two template changes, find and target the revision that holds a known template, and explain when Recreate fits.
- [ ] Set resource requests and an explicit rolling update budget, and predict how they interact on a full node.
- [ ] Remove the private cluster and run directory.

## Sources

Checked 2026-12-02.

- [Linux Foundation CKA FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) documents the exam environment version.
- [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) and [Deployment API reference](https://kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/) cover update strategies, conditions, revision retention, and availability. [ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/) covers ownership, selectors, and adoption.
- [Deployment defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go), [controller utilities](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go), and [controller revision handling](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go) establish API defaults, surge rounding, revision reassignment, and annotation propagation.
- [kubectl set image source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go) and [record flag source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/genericclioptions/record_flags.go) show the deprecated flag and its default. [History](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/history.go) and [undo](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go) show how kubectl reads the ReplicaSet history and restores a retained template.
- [kubectl rollout status](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/) and [its Deployment status handler](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollout_status.go) document the client watch, success message and progress-deadline error. [Controller progress handling](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/progress.go) shows how the controller sets the condition.
- [Release notes for 1.35](https://github.com/kubernetes/kubernetes/blob/v1.35.0/CHANGELOG/CHANGELOG-1.35.md), [1.36](https://github.com/kubernetes/kubernetes/blob/v1.36.0/CHANGELOG/CHANGELOG-1.36.md) and [1.37](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md) track changes through the lab release. The [tagged feature gate source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) confirms the default and maturity of terminating-replica tracking. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [kubectl create deployment](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/), [kubectl scale](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/), [kubectl rollout undo](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_undo/), and [kubectl wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) document the flags used in the exercise.
- [kubectl overview](https://kubernetes.io/docs/reference/kubectl/#resource-types) lists resource short names such as `deploy` and `rs`. [kubectl rollout](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/) lists the resource types it manages. [kubectl describe](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [kubectl set resources](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/), [kubectl create namespace](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_namespace/) and [JSONPath support](https://kubernetes.io/docs/reference/kubectl/jsonpath/) document the other commands and output templates. [Debug Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/) explains Pending Pods and scheduler messages. The [ReplicaSet status code](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/replicaset/replica_set_utils.go) sets `ReplicaFailure` for create and delete failures.
- [Resource requests and limits](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) and [container probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/) explain scheduling, resource enforcement, and readiness.
- [kind release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) publish the node image digest, [kind's creation code](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) documents failed-create handling, and [the deletion code](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/delete/delete.go) shows how kind handles kubeconfig errors and node deletion. [Kubernetes version skew](https://kubernetes.io/releases/version-skew-policy/#kubectl) defines the client range. [Kubelet defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) set `failCgroupV1`. [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/) documents `KIND_EXPERIMENTAL_PROVIDER` and `kind get clusters`, and [kind's kubeconfig lock code](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/lock.go) names the `.lock` file. [kubectl version source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/version/version.go) prints the `Client Version:` line. [docker system info](https://docs.docker.com/reference/cli/docker/system/info/) and [the Engine info type](https://github.com/moby/moby/blob/v28.5.2/api/types/system/info.go) define the `ID` and `CgroupVersion` template fields.
- [NGINX releases](https://nginx.org/en/download.html), [official image definitions](https://github.com/docker-library/official-images/blob/master/library/nginx), and [the Docker Hub tag manifests](https://hub.docker.com/_/nginx/tags) establish the two image versions and digests. [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606.html#section-2) reserves `.invalid`.

## Next Module

[Module 2.3: DaemonSets & StatefulSets](../module-2.3-daemonsets-statefulsets/) explains controllers for node-level agents and identity-sensitive workloads.
