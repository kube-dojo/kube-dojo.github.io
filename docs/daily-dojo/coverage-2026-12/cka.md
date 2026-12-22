# Coverage tables: CKA

Part of the [coverage review](../coverage-review-2026-12.md), which explains the ratings. "Practised in" lists every place that asks the learner for the idea: a unit question, the lesson quiz, a prediction in the text, or the lab. The last column names the unit that is missing, or the present unit that needs one more question. An outcome row lists every unit whose question practises part of it.

## Module 2.1: Pods Deep-Dive

Pack `cka-module-2.1`: 8 units, 15 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Implement Pods imperatively and declaratively with requests, probes and security contexts** | unit 2, 8 | **partly practised** | |
| `kubectl run ... --dry-run=client -o yaml > pod.yaml` writes a manifest without creating a Pod. | quiz 7; lab | **unit missing** | `generate-a-manifest` |
| Requests decide placement, limits act on the running container. | unit 2 | practised |  |
| Most of a running Pod’s spec cannot change: an image can, an environment variable needs a replaced Pod. | quiz 8; lab | **unit missing** | `change-a-running-pod` |
| `runAsUser` and `fsGroup` can be Pod defaults; `allowPrivilegeEscalation` and `readOnlyRootFilesystem` sit on the container. | nothing | **unit missing** | `security-context-levels` |
| With a read-only root filesystem the container starts, then the application fails when it writes. | prediction | **unit missing** | `security-context-levels` |
| Write, apply and verify a full Pod with init container, sidecar, probe and volumes. | lab | better in the lab |  |
| **O2. Diagnose Pending, ImagePullBackOff, CrashLoopBackOff, readiness failures and OOMKilled** | unit 3, 6 | **partly practised** | |
| READY counts app containers and native sidecars; one unready container keeps the Pod out of Services. | quiz 4; lab | **unit missing** | `running-but-not-ready` |
| Exceeding the memory limit kills the container (`OOMKilled`); exceeding the CPU limit only slows it. | quiz 2 | **question missing** | unit 2 |
| Pod conditions name the stage that blocks: scheduled, initialized, containers ready, ready. | lab | **unit missing** | `running-but-not-ready` |
| RESTARTS is a counter; the cause is in Last State, the exit code and `logs --previous`. | quiz 2; lab | **unit missing** | `crash-loop-evidence` |
| Pick a command that can answer: Events before a container exists, logs only after it ran. | unit 6; quiz 1, 7 | practised |  |
| A Pending Pod with no node points to scheduling; one with a node points to images, volumes or init work. | quiz 1 | **question missing** | unit 6 |
| In a Pod with several containers `logs` and `exec` pick a default; name the container with `-c`. | quiz 6; lab | **unit missing** | `name-the-container` |
| An image without a shell needs `kubectl debug` with an ephemeral container, not `exec`. | nothing | **unit missing** | `no-shell-in-the-image` |
| A failing init container stops everything after it: STATUS shows `Init:`, read its log with `-c`. | quiz 3 | **unit missing** | `init-container-fails` |
| **O3. Configure liveness, readiness and startup probes** | unit 8 | **partly practised** | |
| Choose the probe by what its failure does: liveness restarts, readiness removes traffic, startup holds the others. | unit 8; quiz 5; prediction | practised |  |
| A dependency check belongs in readiness; in liveness it turns a slow database into restarts. | quiz 5 | **question missing** | unit 8 |
| `periodSeconds` times `failureThreshold` is the time a probe allows; the defaults are 10 and 3. | nothing | **unit missing** | `probe-budget` |
| An HTTP, TCP or exec check proves different things; an open port does not prove a working app. | nothing | **unit missing** | `what-a-probe-checks` |
| The kubelet probes the Pod IP, so an app that listens only on localhost fails its probe. | nothing | **unit missing** | `what-a-probe-checks` |
| **O4. Design multi-container Pods with init containers, sidecars, volumes and shared networking** | unit 1, 7 | **partly practised** | |
| Containers in a Pod share one network: they meet on localhost and cannot open the same port twice. | unit 1; quiz 6; prediction; lab | practised |  |
| The scheduler adds up the requests of all containers, so a large sidecar can keep the whole Pod Pending. | nothing | **unit missing** | `requests-add-up` |
| Keep a helper in the Pod when it shares the app’s fate; split it when it scales or fails alone. | nothing | **unit missing** | `one-pod-or-two` |
| A regular init container finishes setup; a native sidecar stays and runs beside the app. | unit 7; quiz 3; prediction; lab | practised |  |
| Init work can run again, so it must be safe to repeat. | nothing | **unit missing** | `init-container-fails` |
| Unlike a second app container, a native sidecar starts first, stops last and lets a Job finish. | quiz 3; lab | **unit missing** | `sidecar-or-second-container` |
| Containers share files only through a volume that each of them mounts; an `emptyDir` dies with the Pod. | lab | **unit missing** | `share-files-by-volume` |
| Test one hop at a time: localhost, Pod IP and Service each test a different path. | lab | **unit missing** | `one-hop-at-a-time` |
| **O5. Evaluate restart policies, phases and termination** | unit 3, 4, 5 | **partly practised** | |
| STATUS mixes layers: the phase can be Running or Pending while STATUS shows a waiting reason. | unit 3 | practised |  |
| Restart policy and exit code together decide whether a container starts again and the final phase. | unit 4; prediction | practised |  |
| Deletion sends the stop signal, waits out the grace period, then sends SIGKILL. | unit 5; lab | practised |  |
| A preStop hook spends the same grace period. | lab | **question missing** | unit 5 |
| Forced deletion removes the object without confirmation, so containers can keep running. | nothing | **question missing** | unit 5 |
| **Serves no stated outcome** | | | |
| Pod names and IPs change on replacement; clients use a Service. | nothing | leave in the lesson |  |
| Server-side dry run and `kubectl diff` check a manifest before it is applied. | nothing | leave in the lesson |  |
| Pin image tags or digests. | nothing | leave in the lesson |  |
| Container-level restart rules and other feature states by release. | nothing | leave in the lesson |  |
| A bare Pod is not replaced when its node fails; a controller does that. | nothing | leave in the lesson |  |
| Empty logs can mean the process ended early, writes to a file or was blocked. | nothing | leave in the lesson |  |
| Mounting over nginx’s log directory hides the links that feed `kubectl logs`. | lab | better in the lab |  |
| Read a Pod’s IP and node with `-o wide` or JSONPath. | lab | better in the lab |  |

## Module 2.2: Deployments & ReplicaSets

Pack `cka-module-2.2`: 6 units, 8 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Implement Deployments with selectors, templates, requests and update settings** | unit 2 | **partly practised** | |
| Generate a starting manifest with `kubectl create deployment NAME --image=IMAGE --replicas=N --dry-run=client -o yaml`, then edit it. | lab | **unit missing** | `generate-then-edit` |
| `spec.selector.matchLabels` must match `spec.template.metadata.labels`, and the selector cannot be changed after creation. | lab | **unit missing** | `deployment-yaml-fields` |
| Update settings sit in `spec.strategy.rollingUpdate` beside the template; requests sit in the container's `resources.requests`. | lab | **unit missing** | `deployment-yaml-fields` |
| Limits throttle CPU or kill on memory; requests decide placement. | nothing | leave in the lesson |  |
| **O2. Diagnose stuck rollouts from conditions, ReplicaSets, Pods and events** | unit 4, 6 | **partly practised** | |
| Prove which object owns a ReplicaSet or Pod by comparing owner reference UIDs, not names or labels. | lab | better in the lab |  |
| `READY`, `UP-TO-DATE` and `AVAILABLE` differ: new-template Pods can all exist while none of them is available. | prediction; lab | **unit missing** | `read-the-counts` |
| With no unavailable replicas allowed, a new Pod that never becomes Ready stalls the rollout while all old Pods keep serving. | prediction; lab | **question missing** | unit 2 |
| A client timeout ends your wait, not the rollout; only `ProgressDeadlineExceeded` is the controller's report of a stall, and nothing is undone. | unit 6; quiz 5; lab | practised |  |
| `Available=True` can come from old Pods while the update is stuck. | unit 6; lab | practised |  |
| `ReplicaFailure` means Pods could not be created, for example by quota; a scheduling failure shows on a Pod that exists. | nothing | **unit missing** | `trace-the-stuck-rollout` |
| Trace a stall downward: Deployment conditions, the newest ReplicaSet, its Pods, then their events. | quiz 1, 2; lab | **unit missing** | `trace-the-stuck-rollout` |
| The Pod's state points to the cause: image pull, crash with previous logs, failing readiness or unschedulable. | quiz 1, 2; lab | leave in the lesson |  |
| `kubectl describe` with a selector that matches several Pods omits events unless you add `--show-events=true`. | lab | better in the lab |  |
| **O3. Perform scaling, image updates, pause and resume, rollback and history inspection fast** | unit 1, 3, 4 | **partly practised** | |
| Scale the Deployment, not its ReplicaSet or Pods; the parent overwrites a change made to a child. | unit 1; lab | practised |  |
| A template change starts a rollout with another ReplicaSet; changing only the replica count does not. | quiz 6; lab | **unit missing** | `what-starts-a-rollout` |
| New content behind the same mutable tag leaves the template unchanged, so no rollout starts and history cannot name the image. | nothing | **unit missing** | `what-starts-a-rollout` |
| Old ReplicaSets stay at zero replicas so undo can scale one up; pruned history leaves nothing to restore. | prediction; lab | **question missing** | unit 3 |
| Scaling to zero stops the Pods but keeps the Deployment, its selector and its history. | lab | better in the lab |  |
| `kubectl set image deployment/NAME CONTAINER=IMAGE` names the container, not the Deployment; `set env` and `set resources` edit the template too. | lab | **unit missing** | `update-the-template` |
| The change cause goes into the Deployment's own annotations, not the Pod template's, in the same update. | lab | **unit missing** | `record-a-change-cause` |
| Inspect a revision's template before `rollout undo --to-revision=N`; a bare undo takes the previous one, and numbers move. | unit 3; quiz 7; lab | practised |  |
| Undo restores the Pod template only; it does not revert a database migration or other outside changes. | nothing | **question missing** | unit 3 |
| Pause, make several template edits, then resume: one rollout and one revision; until the resume nothing rolls out. | unit 4; quiz 3; lab | practised |  |
| While paused, the progress deadline is not evaluated and undo is refused. | nothing | leave in the lesson |  |
| Switching an existing Deployment to Recreate requires removing the `rollingUpdate` settings in the same change. | lab | better in the lab |  |
| Patch, edit or a file can all change the Deployment; choose by speed and risk of a wrong field. | lab | better in the lab |  |
| **O4. Choose RollingUpdate or Recreate by availability, compatibility and resources** | unit 2, 5 | **partly practised** | |
| `maxSurge` rounds up and `maxUnavailable` rounds down; the defaults of 25% give the Pod ceiling and the availability floor. | unit 2 | practised |  |
| Turn a requirement into a budget: one extra Pod and full availability means `maxSurge: 1`, `maxUnavailable: 0`. | lab | **unit missing** | `choose-the-budget` |
| On nodes without spare room a surge Pod stays Pending; `maxSurge: 0` with `maxUnavailable: 1` lets the update proceed. | prediction; lab | **unit missing** | `choose-the-budget` |
| Choose RollingUpdate when versions may overlap; choose Recreate, with downtime, when they may not. | unit 5; quiz 4; lab | practised |  |
| **Serves no stated outcome** | | | |
| If the Deployment is healthy but requests fail, check whether the Service selector matches the Ready Pods. | nothing | leave in the lesson |  |
| Versions, feature states, image tags and which kinds `kubectl rollout` accepts. | nothing | leave in the lesson |  |

## Module 2.6: Scheduling

Pack `cka-module-2.6`: 6 units, 9 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Write and verify node selectors, required and preferred node affinity** | unit 1, 2 | **partly practised** | |
| Every pair in `nodeSelector` must match labels on the same node. | unit 1; prediction; lab | practised |  |
| A required term filters nodes; a preferred term only adds score, so it cannot save an ineligible node or guarantee placement. | unit 2; quiz 1; lab | practised |  |
| Node selector terms are ORed, expressions inside one term are ANDed, and values in one `In` list are alternatives. | unit 2; quiz 1; lab | practised |  |
| If a Pod sets both `nodeSelector` and required node affinity, a node must pass both. | nothing | leave in the lesson |  |
| Required node affinity nests `nodeSelectorTerms` and `matchExpressions`; a preferred entry nests `weight` and `preference`. | lab | **unit missing** | `affinity-yaml-shape` |
| `NotIn` and `DoesNotExist` also match nodes that lack the key; `Exists` needs the key with any value. | nothing | **unit missing** | `operators-and-missing-labels` |
| A later label change does not evict a running Pod, because node affinity is ignored during execution. | nothing | **unit missing** | `what-happens-to-running-pods` |
| **O2. Reserve a node pool with taint, toleration and a selection rule** | unit 4 | **partly practised** | |
| `kubectl label node NAME key=value` and `kubectl taint node NAME key=value:Effect` set them; a trailing `-` removes them. | lab | **unit missing** | `label-and-taint-commands` |
| `NoSchedule` keeps new Pods off and leaves existing ones; `NoExecute` also evicts Pods without a toleration. | nothing | **unit missing** | `what-happens-to-running-pods` |
| A toleration permits a tainted node but does not attract; reserving a pool also needs a required label rule. | unit 4; quiz 2; prediction; lab | practised |  |
| A toleration matches on key, value and effect; `Exists` takes no value, an empty effect matches all, and a bare `Exists` tolerates everything. | lab | **unit missing** | `does-the-toleration-match` |
| Default tolerations keep a Pod bound for 300 seconds after its node becomes unready; `tolerationSeconds` sets that time. | nothing | leave in the lesson |  |
| Write and submit a full reservation with labels, taint and manifests, then verify it on `.spec.nodeName`. | lab | better in the lab |  |
| **O3. Choose pod affinity, anti-affinity or topology spread for replicas** | unit 3, 5 | **partly practised** | |
| Pod anti-affinity lists `labelSelector` and `topologyKey` directly under the required field, without node selector terms. | lab | **unit missing** | `affinity-yaml-shape` |
| `topologyKey` defines the domain; required anti-affinity leaves a replica unbound when every domain already has a match. | unit 3; quiz 3; lab | practised |  |
| Choose by need: strict uniqueness takes required anti-affinity, balance takes spread, and progress at any cost takes `ScheduleAnyway` or a preference. | quiz 3; prediction; lab | **unit missing** | `pick-the-replica-rule` |
| Strict one-per-host rules can stall a rolling update, because the surge Pod finds no free host. | nothing | **unit missing** | `pick-the-replica-rule` |
| Required pod affinity needs an existing peer in the domain; without one the Pod waits, unless it matches its own rule. | quiz 5 | **unit missing** | `who-counts-as-a-peer` |
| A Pod affinity term looks only in the incoming Pod's own namespace unless it names others. | nothing | **unit missing** | `who-counts-as-a-peer` |
| A hard spread rule compares the target's count after placement with the global minimum against `maxSkew`. | unit 5; quiz 6; lab | practised |  |
| The spread selector must match the Pod template's own labels, or replicas do not count themselves. | lab | **question missing** | unit 5 |
| A spread rule sits in `spec.topologySpreadConstraints` with `maxSkew`, `topologyKey`, `whenUnsatisfiable` and `labelSelector`. | lab | **unit missing** | `spread-yaml-shape` |
| With fewer eligible domains than `minDomains`, the minimum counts as zero and placement gets stricter. | quiz 6; prediction; lab | leave in the lesson |  |
| **O4. Diagnose an unbound Pod from condition, events and node data** | unit 6 | **partly practised** | |
| Check `.spec.nodeName` first: a Pending Pod with a node is bound, so look at image pulls and mounts there. | nothing | **question missing** | unit 6 |
| For insufficient CPU, compare the Pod's request with allocatable minus existing requests, not with live usage. | unit 6; quiz 4 | practised |  |
| A `FailedScheduling` event counts nodes per reason but names neither the node nor the taint; read the nodes before changing the Pod. | quiz 4; lab | **unit missing** | `read-the-scheduling-event` |
| A scheduling gate holds the Pod until a controller removes it; gates can be removed later but not added. | lab | better in the lab |  |
| Check that candidate nodes carry the topology label before relying on a rule that uses it. | lab | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Inclusion policies and `matchLabelKeys` change which nodes and Pods are counted. | nothing | leave in the lesson |  |
| Setting `.spec.nodeName` yourself bypasses the scheduler, so `NoSchedule` cannot stop it. | nothing | leave in the lesson |  |
| GPU requests, DaemonSet tolerations, image tags and feature states. | nothing | leave in the lesson |  |
