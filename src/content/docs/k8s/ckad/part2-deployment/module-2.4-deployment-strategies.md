---
revision_pending: false
title: "Module 2.4: Deployment Strategies"
slug: k8s/ckad/part2-deployment/module-2.4-deployment-strategies
sidebar:
  order: 4
lab:
  id: ckad-2.4-deployment-strategies
  url: https://killercoda.com/kubedojo/scenario/ckad-2.4-deployment-strategies
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Conceptual understanding with practical implementation
>
> **Time to Complete**: 40-50 minutes
>
> **Prerequisites**: [Module 2.1 (Deployments)](../module-2.1-deployments/), understanding of Services

---

## Learning Outcomes

After completing this module, you will be able to:

- **Implement** rolling update, blue/green, and canary deployment strategies with Kubernetes Deployments and Services.
- **Compare** rolling update, recreate, blue/green, and canary strategies against availability, rollback, resource, and risk constraints.
- **Design** a deployment strategy that meets explicit uptime, rollout speed, and rollback requirements for a workload.
- **Evaluate** rollout health with readiness probes, rollout status, endpoints, and Service selectors before proceeding or rolling back.

---

## Why This Module Matters

Hypothetical scenario: you maintain a small HTTP API with four replicas behind a Kubernetes Service. A new container image passes unit tests, but it takes 30 seconds longer to initialize because it now loads a larger rules file at startup. If you replace every pod too aggressively, users may receive connection resets even though the Deployment eventually becomes healthy; if you route all traffic to a new environment before testing it, every user becomes part of your smoke test. Deployment strategy is the discipline of deciding how much change the cluster should expose at once, how much spare capacity you need, and how quickly you can retreat when the new version misbehaves.

The CKAD exam does not expect you to operate a full release platform, but it does expect you to reason clearly with Kubernetes-native building blocks. You should be comfortable configuring the built-in rolling update strategy, switching a Service between blue and green Deployments, splitting traffic approximately across stable and canary pods, and diagnosing why a rollout stalls. Those tasks look simple when each command is shown in isolation; they become exam-relevant when labels, selectors, readiness, and rollout limits interact under time pressure.

The restaurant menu analogy is useful because it makes the traffic shape visible. Rolling updates are like gradually replacing menu pages while customers continue arriving, so some customers see the old menu and some see the new one during the transition. Blue/green is like running two complete kitchens and moving the dining room to the new kitchen only after it is prepared. Canary is like serving the new dish to a small group first, observing whether the kitchen and diners cope with it, and then increasing the share only if the early signal is healthy.

---

## Strategy Overview: Traffic Shape, Cost, and Failure Blast Radius

Deployment strategies exist because "new image" is not a single operational event. A Deployment controller creates ReplicaSets, ReplicaSets create Pods, Services select Pods by label, kube-proxy or the data plane sends traffic to ready endpoints, and users experience the combined effect. The strategy you choose determines how many old and new pods coexist, whether a Service selector changes, how much spare capacity the scheduler must find, and whether rollback means changing an image, scaling a Deployment, or moving a selector back to a known-good environment.

The four strategies in this module are not competitors in a single ranking; each optimizes a different constraint. Rolling update is the default because it usually gives acceptable availability with low extra resource cost. Recreate is intentionally disruptive but useful when two versions must not run together. Blue/green spends more capacity to keep rollback simple and fast. Canary accepts a longer release process so that a smaller group of requests sees the new behavior first.

Think of each strategy as a contract between release speed and blast radius. Rolling update says, "I will change the fleet gradually, and I need the application to tolerate mixed versions." Recreate says, "I will avoid mixed versions by accepting an outage." Blue/green says, "I will prepare the whole new environment before moving users." Canary says, "I will use real traffic as a measured signal before full promotion." Naming that contract first prevents you from treating every deployment as an image update command.

That distinction also helps when a task gives incomplete information. If the prompt mentions strict schema incompatibility, mixed versions are the danger and Recreate becomes plausible even though it causes downtime. If the prompt emphasizes a fast way back, the Service selector becomes the useful control point and blue/green rises in priority. If the prompt talks about exposing a small share of users first, native canary is the expected Kubernetes-only answer, with the caveat that pod ratios are approximate.

| Strategy | Downtime | Rollback | Resource Cost | Risk |
|----------|----------|----------|---------------|------|
| **Rolling Update** | None expected when readiness, spare capacity, and shutdown are handled | Gradual, through rollout undo or another image update | Low to medium depending on `maxSurge` | Low, gradual exposure |
| **Recreate** | Yes, because old pods terminate before new pods start | Another interruption, as long as the old version needs to start | Low | Low for version conflicts, at the price of an outage |
| **Blue/Green** | None expected for new connections when green is ready | Service selector switch back to blue, effective once the nodes have the new endpoints | About 2x during overlap | Low |
| **Canary** | None during normal operation | Fast by scaling canary to zero or removing it from Service selection | Low to medium | Very low for user blast radius |

| Strategy | Best For |
|----------|----------|
| Rolling Update | Most stateless applications where old and new versions can coexist |
| Recreate | Apps that cannot run multiple versions against the same backing state |
| Blue/Green | Critical apps where a fast traffic switch and fast rollback matter more than temporary capacity |
| Canary | Risk-averse deployments where real traffic feedback should start small |

Pause and predict: your application has four replicas and you need to update it to a new version. Rank rolling update, recreate, blue/green, and canary by extra pod cost during the transition.

<details>
<summary>Check your reasoning</summary>

Blue/green costs most, because it duplicates the whole serving set. Canary adds a second set of the size you choose, and rolling update adds up to `maxSurge` Pods. Recreate adds none, because it accepts downtime. The order of the middle two depends on your parameters.

</details>

An implementation detail matters here: a Kubernetes Service does not know that one pod is "stable" and another is "canary" unless labels make that distinction selectable. If a Service selector matches both sets, the ready Pods of both sets receive new connections, roughly in proportion to their number. That approximation is good enough for CKAD-style native canaries, but it is not the same as precise weighted routing from a service mesh or ingress controller.

```
+-----------------+       selector: app=myapp       +--------------------------+
| Service: myapp  | --------------------------------> | Ready Pods get traffic   |
+-----------------+                                  +--------------------------+
          |                                                      |
          | matches labels                                      |
          v                                                      v
+------------------+      +------------------+       +--------------------------+
| stable pods v1   |      | canary pods v2   |       | readiness gates traffic  |
| app=myapp        |      | app=myapp        |       | before users see pods    |
+------------------+      +------------------+       +--------------------------+
```

The diagram is deliberately simple because most exam errors happen at this boundary. Learners often configure a correct Deployment and then forget that the Service selector is still pointing at only the old label, or they build a canary Deployment whose pods do not share the label selected by the Service. When a rollout seems to "work" but traffic does not change, inspect labels, selectors, and endpoints before changing the image again.

The safest debugging sequence follows the request path. Start with the Service selector because it defines the candidate pod set. Then inspect pod labels because they decide whether a pod can ever become an endpoint for that Service. Then inspect readiness because a matching pod that is not Ready should still be withheld from traffic. That sequence is faster than repeatedly applying YAML because it asks where the traffic decision is blocked.

Endpoint objects also help you separate "the Service exists" from "the Service can actually send traffic." Kubernetes lists the Pods that match a selector in EndpointSlices (the older Endpoints API is deprecated). A selector that matches nothing leaves them without addresses; a matching Pod that is not Ready is listed with `ready: false` and gets no normal traffic. When diagnosing deployment strategies, endpoint inspection is the bridge between object configuration and user-visible behavior.

---

## Rolling Updates and Recreate: Controller-Managed Replacement

Rolling update is the built-in Deployment strategy that gradually replaces pods from the old ReplicaSet with pods from the new ReplicaSet. The Deployment controller scales the new ReplicaSet up within the `maxSurge` allowance and the old one down within the `maxUnavailable` allowance; the ReplicaSets create and delete the pods. If `maxUnavailable` is above zero, old pods can go before any new pod is available. This means the rollout is not just "start new pods"; it is a paced exchange controlled by readiness, availability, and capacity.

Use rolling update when old and new versions can safely coexist. That usually means the API contract is backward compatible, database migrations are expand-and-contract rather than destructive, and clients can tolerate a short window where different pods serve different versions. If those assumptions are false, a rolling update may be more dangerous than downtime because the system may corrupt shared state while appearing healthy to Kubernetes.

A Deployment rollout also has history. A changed pod template starts a rollout, usually with a new ReplicaSet (changes made while paused count as one, and a template that matches a retained ReplicaSet reuses it), and Kubernetes scales the old and new ReplicaSets according to the strategy. That history is why rollback commands can work for ordinary rolling updates: the controller can return to a previous pod template when the old ReplicaSet still exists. It is also why labels in the pod template matter so much, because the ReplicaSet creates pods from that template rather than from the Deployment metadata alone.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1        # Can exceed replicas by 1
      maxUnavailable: 1  # At most 1 unavailable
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
        image: nginx:1.25
```

The configuration above allows up to five active pods during the rollout and tolerates one unavailable pod. Pods that are already terminating do not count, so you can see more than five. With four desired replicas, that gives the controller enough room to create one new pod before removing one old pod. If the new pod fails readiness, the controller does not keep blindly deleting old pods because the availability calculation has not improved.

The availability calculation is the part to internalize. Kubernetes is not trying to keep an exact number of total pods during every second of the rollout; it is trying to respect the bounds you gave it while moving the desired template forward. A pod that exists but is not available does not satisfy the same condition as a ready old pod. That is why readiness probes, Pending pods, and rollout limits belong in the same mental model.

```mermaid
flowchart TB
    subgraph Start ["Start (4 running)"]
        direction LR
        s1[v1] ~~~ s2[v1] ~~~ s3[v1] ~~~ s4[v1]
    end
    subgraph Step1 ["Step 1 (3 old, 1 new starting)"]
        direction LR
        a1[v1] ~~~ a2[v1] ~~~ a3[v1] ~~~ a4[--] ~~~ a5[v2]
    end
    subgraph Step2 ["Step 2 (2 old, 2 new)"]
        direction LR
        b1[v1] ~~~ b2[v1] ~~~ b3[--] ~~~ b4[v2] ~~~ b5[v2]
    end
    subgraph Step3 ["Step 3 (1 old, 3 new)"]
        direction LR
        c1[v1] ~~~ c2[--] ~~~ c3[v2] ~~~ c4[v2] ~~~ c5[v2]
    end
    subgraph Step4 ["Step 4 (4 new, complete)"]
        direction LR
        d1[v2] ~~~ d2[v2] ~~~ d3[v2] ~~~ d4[v2]
    end
    Start --> Step1 --> Step2 --> Step3 --> Step4
```

To observe the mechanism, update the image, list ReplicaSets and pods at once, and only then wait for the rollout: `kubectl rollout status` returns when the exchange is over. The block below is a pattern. It assumes that `web-app` from above already runs; Task 1 has a complete version.

When you watch the rollout, pay attention to names as well as counts. New pods usually belong to a newer ReplicaSet hash, while old pods retain the previous hash until they are terminated. If the rollout pauses, the pod list often tells you whether the controller is waiting on readiness, scheduling, image pulling, or crash recovery. The command output is not just confirmation; it is evidence for the next decision.

```bash
kubectl set image deploy/web-app nginx=nginx:1.26
kubectl get rs,pods -l app=web   # a snapshot of the exchange
kubectl rollout status deploy/web-app
```

Recreate is the opposite choice: it removes all old pods first and creates new pods after the old set is gone. That sounds primitive, but it can be the correct answer when the application cannot tolerate two versions running at the same time. A single-writer workload, an application with filesystem locks, or a service that performs a non-backward-compatible schema migration may be safer with a scheduled interruption than with mixed-version concurrency. The manifest shows the pattern; a real database also needs a volume and a Secret for the password.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: database-app
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: database
  template:
    metadata:
      labels:
        app: database
    spec:
      containers:
      - name: postgres
        image: postgres:16
        env:
        - name: POSTGRES_PASSWORD  # the image refuses to initialize without one
          value: example-only
```

```mermaid
flowchart TB
    subgraph Start ["Start"]
        direction LR
        s1[v1] ~~~ s2[v1] ~~~ s3[v1]
    end
    subgraph Step1 ["Step 1 (all old pods terminated)"]
        direction LR
        a1[--] ~~~ a2[--] ~~~ a3[--]
    end
    subgraph Step2 ["Step 2 (all new pods created)"]
        direction LR
        b1[v2] ~~~ b2[v2] ~~~ b3[v2]
    end
    Start --> Step1 --> Step2
```

Pause and predict: a `Recreate` Deployment has three replicas and you watch its pods during an image update. What do you see, and what do clients see?

<details>
<summary>Check your reasoning</summary>

All three old pods terminate, and only after they are gone does the controller create new ones. Clients of a live Service see an interruption. That is not a Kubernetes bug; it is the tradeoff the strategy makes to prevent overlap.

</details>

The rolling update parameters are the real lever for most CKAD tasks. `maxSurge` controls how many extra pods the controller may create above the desired replica count, and `maxUnavailable` controls how many desired pods may be unavailable during the rollout. Both can be absolute numbers or percentages, and the defaults are commonly acceptable for resilient stateless services, but exam scenarios often ask for no unavailable replicas or a faster rollout. Percentages round up for `maxSurge` and down for `maxUnavailable`.

```yaml
rollingUpdate:
  maxSurge: 25%        # default; a number such as 2 also works
  maxUnavailable: 25%  # default; 0 keeps every desired replica available
```

```yaml
# Conservative: available replicas never drop below the desired count
rollingUpdate:
  maxSurge: 1
  maxUnavailable: 0
---
# Fast update (aggressive)
rollingUpdate:
  maxSurge: 100%
  maxUnavailable: 50%
---
# Balanced (default)
rollingUpdate:
  maxSurge: 25%
  maxUnavailable: 25%
```

The conservative pattern is attractive, but it can stall on a full cluster. Imagine six replicas with `maxSurge: 50%` and `maxUnavailable: 0`; Kubernetes may create three extra pods, but if those pods remain Pending because the cluster has no spare capacity, the controller cannot delete old pods because doing so would violate `maxUnavailable: 0`. The correct diagnosis is not "rollout command failed"; it is a resource and availability constraint deadlock that you solve by adding capacity or allowing a small unavailability budget. Reducing the surge does not free any room.

The opposite configuration can fail in a different way. If `maxUnavailable` is high and `maxSurge` is low, the rollout may move quickly by taking old pods out of service before replacement capacity is proven. That can be acceptable for batch workers or internal tools with retrying clients, but it is risky for interactive services. A senior answer explains both sides: conservative settings protect users but require capacity, while aggressive settings save capacity but increase the chance of visible interruption.

Deployment progress is also bounded by time, not only by pod counts. Kubernetes tracks whether a Deployment is making progress, and a rollout that cannot produce available pods eventually reports a failed progress condition rather than waiting silently forever. For CKAD purposes, you do not need to tune every deadline field, but you should recognize the symptom: a rollout that is stuck on unavailable new pods needs pod events, readiness inspection, and scheduler evidence, not another image update.

---

## Blue/Green Deployment: Switching a Service Selector

Blue/green deployment separates release preparation from traffic movement. The blue Deployment keeps serving production traffic while the green Deployment starts with the new image, the same replica count, and enough labels to identify it as a complete alternative environment. After green is healthy and tested, you patch the Service selector. That is one API change, which the EndpointSlice controller and then every node pick up shortly afterwards.

The rollback model is the main reason to spend the extra capacity. If the Service selector points to `version: green` and users report errors, you can patch it back to `version: blue` without rebuilding the old ReplicaSet. That does not mean blue/green removes all risk; a bad database migration, shared cache mutation, or irreversible external side effect can still make rollback hard. The strategy gives you a fast traffic switch, not a time machine.

Selector management is where most blue/green mistakes hide. You need one release label that tells blue from green, and that label is the part you change during the switch. A second, stable label such as `app` is optional, but without it a selector on `version` alone can catch Pods of another application. Services select Pods by labels, never Deployments by name.

You should also decide how long to keep the old environment after a successful switch. Keeping blue alive gives you a fast rollback path while metrics settle, but it consumes capacity and may continue holding connections, caches, or background work. Deleting blue immediately saves resources but turns rollback into a redeploy.

The steps below are one sequence. Run the exercise's [Setup](#setup) first: it creates a private cluster and the helpers `backends` (ready Pods of a Service per Deployment), `tally` (which nginx version answers new connections) and `wait_for` (repeat a command until it prints a given text).

### Step 1: Deploy Blue (Current)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-blue
spec:
  replicas: 3
  selector:
    matchLabels:
      app: myapp
      version: blue
  template:
    metadata:
      labels:
        app: myapp
        version: blue
    spec:
      containers:
      - name: app
        image: nginx:1.25
EOF
kubectl rollout status deploy/app-blue --timeout=180s
```

### Step 2: Create Service (Points to Blue)

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: myapp
spec:
  selector:
    app: myapp
    version: blue  # Points to blue
  ports:
  - port: 80
EOF
wait_for "3 app-blue" backends myapp
wait_for "20 nginx/1.25" tally myapp 20
```

### Step 3: Deploy Green (New Version)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-green
spec:
  replicas: 3
  selector:
    matchLabels:
      app: myapp
      version: green
  template:
    metadata:
      labels:
        app: myapp
        version: green
    spec:
      containers:
      - name: app
        image: nginx:1.26
EOF
kubectl rollout status deploy/app-green --timeout=180s
# A second Service reaches green directly; myapp still selects blue
kubectl expose deploy app-green --name=myapp-green --port=80
wait_for "20 nginx/1.26" tally myapp-green 20
tally myapp 20
```

Stop and think: suppose the direct test of green had failed here. What would you change, and which users would notice?

<details>
<summary>Check your reasoning</summary>

Fix or delete green and leave the Service `myapp` alone. No user notices, because `myapp` still selects blue: the last `tally` above printed only `nginx/1.25`.

</details>

### Step 4: Switch Traffic

```bash
kubectl patch svc myapp -p '{"spec":{"selector":{"version":"green"}}}'
wait_for "3 app-green" backends myapp
wait_for "20 nginx/1.26" tally myapp 20
```

The patch changes only `version`, not `app`. The API server validates the Service object, but it does not check that any Pod carries the labels, so a typo in the selector is accepted and leaves the Service without backends. Look at the EndpointSlices after every patch (`backends`, or `kubectl get endpointslices -l kubernetes.io/service-name=myapp`), and then send a request: a listed address does not prove that the application answers.

Changing a selector decides where new connections go. It does not close connections that already exist, so long-lived connections can stay on the old version after the switch.

### Step 5: Go Back, Then Finish

Practise the way back while blue still runs. Then return to green, and delete blue only when the Service no longer uses it.

```bash
kubectl patch svc myapp -p '{"spec":{"selector":{"version":"blue"}}}'
wait_for "20 nginx/1.25" tally myapp 20
kubectl patch svc myapp -p '{"spec":{"selector":{"version":"green"}}}'
wait_for "3 app-green" backends myapp
wait_for "20 nginx/1.26" tally myapp 20
# Blue is idle now
kubectl delete deploy app-blue
tally myapp 20
# Clean up the walkthrough
kubectl delete svc/myapp svc/myapp-green deploy/app-green
```

A common trap in imperative versions of this task is `kubectl label deploy app-blue version=blue`. It labels the Deployment object, not its Pods. The label belongs in `spec.template.metadata.labels`, and adding it there to a running Deployment starts a rollout. Task 6 practises that.

---

## Canary Deployment: Approximate Native Traffic Splitting

A Kubernetes-native canary usually uses two Deployments and one Service. The stable Deployment and canary Deployment share one label that the Service selects, while each Deployment also keeps its own track label for management. The usual proxy modes pick a backend for each new connection, so the canary's share follows its share of the ready Pods: one of ten is about 10%, one of six about 17%.

That share holds only on average and only roughly. It counts connections, not requests or users: a client that reuses one connection stays on one Pod, and session affinity pins clients as well. Exact percentages or header-based routing need something beyond a Deployment and a Service, such as a [Gateway API HTTPRoute with weights](https://v1-37.docs.kubernetes.io/docs/tutorials/stateless-application/canary-deployment/#splitting-traffic-using-httproute-optional) and a controller that implements it.

A canary also needs a promotion rule. "Run it for a while" is not a rule; it is a hope. Even in a simple lab, decide what signal would make you continue, pause, or roll back. That signal might be pod readiness, absence of restarts, stable latency from a smoke test, or application metrics in a real environment. Kubernetes gives you the mechanical split, but you still own the decision about whether the new version is healthy enough to receive more traffic.

The split between stable and canary Deployments gives you separate controls. You can scale canary up without changing the stable image, scale canary down without touching stable, and inspect canary logs independently through its track label. One Deployment normally converges toward one pod template; two Deployments keep both tracks visible.

This walkthrough is again one sequence in the cluster from [Setup](#setup). It uses its own label, `app: shop`, so that no Pod of another walkthrough joins the Service.

### Stable Deployment (Nine Replicas)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-stable
spec:
  replicas: 9
  selector:
    matchLabels:
      app: shop
      track: stable
  template:
    metadata:
      labels:
        app: shop
        track: stable
    spec:
      containers:
      - name: app
        image: nginx:1.25
EOF
kubectl rollout status deploy/app-stable --timeout=180s
```

### Canary Deployment (One Replica)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-canary
spec:
  replicas: 1
  selector:
    matchLabels:
      app: shop
      track: canary
  template:
    metadata:
      labels:
        app: shop
        track: canary
    spec:
      containers:
      - name: app
        image: nginx:1.26
EOF
kubectl rollout status deploy/app-canary --timeout=180s
```

Stop and think: the Service below selects only `app: shop`. How many of 100 new connections do you expect on the canary? What would change if the canary Pod were not Ready?

### Service (Routes to Both)

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector:
    app: shop  # Matches both stable and canary
  ports:
  - port: 80
EOF
wait_for "1 app-canary,9 app-stable" backends shop
tally shop 100
```

<details>
<summary>Check your prediction</summary>

About ten, and rarely exactly ten. Run `tally shop 100` again and the number changes. A canary Pod that is not Ready gets no normal Service traffic, although its Deployment exists and still asks for one replica.

</details>

### Abort, Then Promote

First stop the canary, as you would after a bad signal. Until you update stable, this returns all new connections to the old version. It does not undo what requests on the canary already changed.

```bash
kubectl scale deploy app-canary --replicas=0
wait_for "9 app-stable" backends shop
wait_for "20 nginx/1.25" tally shop 20
```

Now assume the next attempt looks healthy. Each stage waits for Ready Pods before the other track shrinks. Work out the canary's share of each stage before you run it.

```bash
# Stage 1
kubectl scale deploy app-canary --replicas=3
wait_for "3 app-canary,9 app-stable" backends shop
tally shop 100
# Stage 2
kubectl scale deploy app-canary --replicas=5
wait_for "5 app-canary,9 app-stable" backends shop
kubectl scale deploy app-stable --replicas=5
wait_for "5 app-canary,5 app-stable" backends shop
tally shop 100
# Promote: bring stable back to nine replicas, then update it
kubectl scale deploy app-stable --replicas=9
kubectl rollout status deploy/app-stable --timeout=180s
kubectl set image deploy/app-stable app=nginx:1.26
kubectl rollout status deploy/app-stable --timeout=180s
wait_for "5 app-canary,9 app-stable" backends shop
kubectl delete deploy app-canary
wait_for "9 app-stable" backends shop
wait_for "20 nginx/1.26" tally shop 20
# Clean up the walkthrough
kubectl delete svc/shop deploy/app-stable
```

Stage 1 is 3 of 12 Pods, or 25%, because the nine stable Pods still count. Stage 2 is 5 of 10. Always divide by the total number of ready Pods. After stable runs the new image, deleting the canary is no longer a way back; you would need `kubectl rollout undo deploy/app-stable`.

Canary ratios can drift when other controllers change replica counts. A HorizontalPodAutoscaler on stable, a manual scale on canary, or unavailable pods in either track changes the ready endpoint pool that the Service sees. That is why a canary rollout should include observation after each scaling step rather than only the intended math. Counting ready backends shows the possible split; only measured requests or metrics show the real one.

---

## Readiness, Availability, and Rollout Health

Readiness is what prevents a deployment strategy from becoming a polite way to send traffic to broken pods. A pod can be Running while the application inside it is still loading configuration, warming caches, connecting to a database, or waiting for a migration. The Service endpoint controller uses readiness to decide whether a pod should receive traffic, and the Deployment controller uses availability to decide whether the rollout can safely progress.

Without readiness probes, Kubernetes may treat a container as ready as soon as it is running. That default can be acceptable for very simple containers, but it is unsafe for applications with meaningful startup work. A rolling update with `maxUnavailable: 0` can still cause user-visible errors if the new pod enters the Service endpoint set before the application can serve real requests.

Good readiness probes are specific enough to protect users but cheap enough to run frequently. A probe that only checks whether the process exists may pass while the application cannot answer real requests. A probe that performs a slow, fragile dependency check can flap and remove healthy pods from traffic. For CKAD examples, an HTTP check against a lightweight readiness endpoint is usually the clearest pattern.

The next fragment is display-only because it focuses on readiness fields rather than a complete runnable Deployment. Replace `myapp` and the `/ready` path with your real container image and readiness endpoint before applying the pattern in a cluster.

```yaml
spec:
  template:
    spec:
      containers:
      - name: app
        image: myapp
        readinessProbe:
          httpGet:
            path: /ready
            port: 8080
          initialDelaySeconds: 5
          periodSeconds: 5
```

`minReadySeconds` adds another safety buffer after readiness first succeeds. It tells the Deployment controller that a pod must remain ready for a minimum duration before being counted as available. This helps catch applications that briefly pass readiness and then crash because a late dependency fails or a startup background task exits.

Do not confuse readiness with liveness. Readiness answers "should this pod receive traffic right now?" while liveness answers "should Kubernetes restart this container?" A failing readiness probe marks the pod's endpoint as not ready, so the Service stops sending it normal traffic, but does not restart it, which is exactly what you want during warm-up or temporary dependency loss. A failing liveness probe restarts the container, so making it too aggressive can turn a slow startup into a crash loop.

```yaml
spec:
  minReadySeconds: 10  # Pod must be ready 10s before considered available
```

Pause and predict: you deploy a new version using a rolling update, but you forgot to add a readiness probe. The new version takes 30 seconds to start accepting requests. What does `kubectl rollout status` report, and what do users see?

<details>
<summary>Check your reasoning</summary>

Kubernetes considers each pod ready as soon as its container runs, so the rollout can succeed within seconds. New connections then reach pods that do not listen yet, and requests fail. Task 5 measures this.

</details>

Here is a rolling update configuration that combines conservative rollout limits with a simple readiness probe. `maxUnavailable: 0` keeps the desired number of replicas available, and the probe keeps normal Service traffic away from a pod that is not ready. You still need room for the surge pod. The combination does not guarantee every request: an old pod can stop while some nodes still route to it. See [Termination of Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow).

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0  # Available replicas stay at the desired count
  selector:
    matchLabels:
      app: webapp
  template:
    metadata:
      labels:
        app: webapp
    spec:
      containers:
      - name: nginx
        image: nginx:1.25
        readinessProbe:  # No normal Service traffic before this succeeds
          httpGet:
            path: /
            port: 80
          initialDelaySeconds: 2
          periodSeconds: 3
```

When evaluating rollout health, use multiple views instead of trusting a single command. `kubectl rollout status` tells you whether the Deployment controller believes the rollout completed. `kubectl get pods` shows whether pods are Pending, Running, Ready, or restarting. `kubectl get endpointslices -l kubernetes.io/service-name=NAME` shows which addresses the Service has; the table lists at most three and does not show readiness, so add `-o yaml` for the full state. None of the three proves that the application answers. For that, send a request.

That three-view model is also useful under exam pressure. If rollout status is waiting but endpoints still point to old pods, the application may be healthy for users while the release is stalled. If rollout status succeeds but ready pods fail real requests, suspect the probe first, then the application. If pods are Ready but the Service has no endpoints, compare its selector with the pod labels first, then the namespace. Each combination narrows the next command you should run.

Startup probes are another useful distinction when an application has a long initialization path. A startup probe can give the container more time to become alive before liveness checks start enforcing restarts, while readiness still controls traffic admission. You may not need a startup probe for the simple `nginx` examples here, but knowing the separation keeps you from solving slow startup by weakening readiness. Readiness should protect traffic; startup should protect slow boot from premature restarts.

---

## Patterns & Anti-Patterns

The patterns below are deliberately practical rather than philosophical. Each one ties a deployment strategy to a concrete mechanism you can inspect in Kubernetes. If you can explain the mechanism, you can usually solve the exam variant even when object names and labels differ from the examples.

Use the pattern table as a set of if-then rules rather than as a checklist. A workload with backward-compatible changes and solid probes naturally fits the rolling update row. A workload with a risky new recommendation model but compatible state naturally fits the canary row. A workload that needs a fast way back naturally fits the blue/green row. The value is in matching the condition to the mechanism, not memorizing the labels.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Conservative rolling update with readiness | Stateless services that can run old and new versions together | `maxUnavailable: 0` protects capacity while readiness gates Service endpoints | Needs spare capacity for surge pods or the rollout may stall |
| Blue/green selector switch | Critical service where rollback speed matters more than temporary resource cost | Two complete Deployments exist before traffic moves, so rollback is a selector patch | Requires duplicate capacity and careful handling of shared databases |
| Native canary by replica ratio | Simple real-traffic exposure without mesh or ingress weighting | One Service selects both stable and canary pods, and ready endpoint count approximates traffic share | Percentages are approximate, especially with connection reuse and uneven pod readiness |
| Recreate for incompatible versions | Workloads that cannot safely run mixed versions | Old pods terminate before new pods start, preventing concurrent access by two versions | Users see downtime, so schedule and communicate the maintenance window |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Patching only Deployment labels during blue/green | The Service selects pods, so traffic does not move if pod template labels are missing | Patch or define `spec.template.metadata.labels`, then verify endpoints |
| Treating canary pod ratio as exact traffic weight | Short tests and long-lived connections may not reflect the intended percentage | Use native canary for approximate exposure; use a routing layer for exact weights |
| Setting `maxUnavailable: 0` without spare capacity | Surge pods can remain Pending, preventing old pods from being removed | Confirm node capacity or allow a small unavailability budget |
| Skipping readiness probes | Rollouts can complete while users hit pods that are still initializing | Add probes that represent real serving readiness, not only process existence |

The anti-pattern table is also a troubleshooting map. If traffic does not switch, inspect selectors and endpoints. If a rollout stalls, inspect Pending pods and rollout limits. If users see errors while Kubernetes says the rollout succeeded, inspect readiness and application health. These are different failure modes, so they need different first commands.

A useful senior habit is to state the failure domain before choosing the rollback. For a bad container image, rolling back the image or moving the selector may be enough. For a bad Service selector, changing the image will not help because the request path is broken before it reaches a container. For a bad schema migration, neither rollout undo nor a selector patch may restore the old data shape. Kubernetes strategies control traffic and pods; they do not automatically reverse every external side effect.

---

## Decision Framework

Choose the strategy by naming the constraint first. Do not start with the tool you like; start with the thing that must not happen. If mixed versions must not coexist, use Recreate or a carefully staged external migration plan. If downtime must be avoided and versions are compatible, use rolling update. If new connections must return to the old version quickly and spare capacity exists, use blue/green. If the new behavior is risky under real traffic and you can accept gradual promotion, use canary.

The second decision is whether the strategy can be implemented with the primitives available in the task. CKAD-style prompts usually limit you to Deployments, Services, probes, labels, and `kubectl` commands. That means native canary is pod-ratio based, blue/green is selector based, and rolling update is Deployment-controller based. If you find yourself needing exact weights, traffic headers, or automated metric analysis, you have moved beyond the native primitives the exam is likely asking for.

```mermaid
flowchart TD
    A[New version ready] --> B{Can old and new versions run together?}
    B -- No --> C[Use Recreate or redesign migration]
    B -- Yes --> D{Need a fast way back for traffic?}
    D -- Yes --> E[Use Blue/Green with Service selector switch]
    D -- No --> F{Need real-user limited exposure first?}
    F -- Yes --> G[Use Canary with shared Service label]
    F -- No --> H[Use RollingUpdate with probes and rollout limits]
    H --> I{Cluster has spare surge capacity?}
    I -- Yes --> J[maxSurge > 0 and maxUnavailable 0 for conservative rollout]
    I -- No --> K[Allow small maxUnavailable or add capacity]
```

| Requirement | Prefer | Check Before Rollout | Fastest Rollback |
|-------------|--------|----------------------|------------------|
| Lowest operational complexity | Rolling update | Readiness probe, compatible schema, sufficient surge capacity | `kubectl rollout undo` or set the old image |
| No mixed versions | Recreate | Maintenance window, backup, migration order | Reapply old image after interruption |
| Fast traffic reversal | Blue/green | Green readiness, direct smoke test, selector labels | Patch Service selector back to blue |
| Limit connections to the new version | Canary | Shared Service label, replica math, metrics to observe | Scale canary to zero or remove it from Service selection |

Which approach would you choose here and why: a stateless frontend has six replicas, a good readiness endpoint, and a new CSS-only image; the team wants no downtime but has limited node headroom?

<details>
<summary>Check your reasoning</summary>

Rolling update, with limits that match the capacity. If one extra Pod fits, use `maxSurge: 1` and `maxUnavailable: 0`. If none fits, `maxUnavailable` must be at least 1, and five replicas must be able to carry the load. Kubernetes cannot create capacity by configuration, and no setting guarantees that every request succeeds.

</details>

---

## Did You Know?

- **Kubernetes Deployments have used `apps/v1` as the stable API since Kubernetes 1.9, released in December 2017.** CKAD tasks now assume the stable API shape, including required selectors that must match pod template labels.

- **The default rolling update values are `maxSurge: 25%` and `maxUnavailable: 25%`.** For small replica counts, percentage rounding matters, so always reason from the desired replica count before predicting pod totals.

- **A Service selector change does not restart pods.** In blue/green deployments, rollback can be fast because Kubernetes only changes which ready endpoints the Service selects.

- **Native canary traffic is approximate because a Service balances across endpoints, not business percentages.** A 9-to-1 pod ratio is a useful starting point, but exact weighted routing requires an additional traffic management layer.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| No readiness probe | The container process starts before the application can serve real requests, so Kubernetes may add the pod to endpoints too early | Add a readiness probe that checks the actual serving path or dependency gate |
| `maxUnavailable: 100%` on a user-facing Deployment | It looks like a fast rollout setting, but it allows all desired pods to be unavailable during replacement | Keep `maxUnavailable` small, and use `maxSurge` for speed when capacity exists |
| Wrong Service selector for blue/green | The selector is patched to a label that exists on the Deployment object but not on pods | Put release labels in `spec.template.metadata.labels` and verify with `kubectl get endpointslices` |
| Not testing green before the selector switch | Blue keeps production healthy, so the untested green environment can hide until every user is routed there | Test green directly with a temporary Service, port-forward, or in-cluster smoke test |
| Forgetting to scale down or delete the old environment | Blue/green keeps both versions alive, so the old Deployment continues consuming resources after success | Keep blue until rollback risk is acceptable, then delete or scale it down intentionally |
| Assuming canary is exact percentage routing | Native Services select endpoints and do not apply weighted request rules | Use pod ratios for approximate canaries, or a routing layer that supports weights and has them configured |
| Ignoring Pending surge pods | A rollout with `maxUnavailable: 0` may wait forever when the cluster cannot schedule new pods | Inspect pod events, add capacity, or allow a small unavailable budget |

---

## Quiz

<details>
<summary>Your payment processing workload cannot safely run two application versions against the same schema. You need to deploy a new image during a maintenance window. Which strategy should you choose, and what should you verify first?</summary>

Choose `Recreate` unless the schema migration plan has been redesigned for mixed-version compatibility. Recreate intentionally terminates old pods before starting new ones, which prevents concurrent old and new application code from touching the same incompatible state. Before starting, verify the backup or rollback plan, the migration order, and the expected downtime window. Rolling update, canary, and blue/green all allow overlap unless you add additional controls outside the basic strategy.

</details>

<details>
<summary>You switch a Service from <code>version: blue</code> to <code>version: green</code>, and users immediately report errors. What is the fastest Kubernetes-native recovery action, and what should your postmortem inspect?</summary>

Patch the Service selector back to `version: blue` if blue still represents the last known-good environment. That is the operational value of blue/green: rollback can be a selector change instead of a rebuilt Deployment. The postmortem should inspect whether green pods were Ready, whether a direct smoke test was performed before the switch, and whether the database or external dependencies changed in a way that selector rollback cannot undo. If the selector patch points to no endpoints, inspect pod template labels before changing images again.

</details>

<details>
<summary>Your team wants roughly 10% of real traffic to reach <code>myapp:2.0</code> while 90% remains on <code>myapp:1.0</code>, using only Deployments and a Service. How would you implement it, and what limitation would you explain?</summary>

Create a stable Deployment with nine replicas running `myapp:1.0` and a canary Deployment with one replica running `myapp:2.0`. Give both pod templates a shared label such as `app: myapp`, and configure the Service selector to match that shared label. Give each Deployment its own label, such as `track: stable` or `track: canary`, in both its selector and its pod template, so the two never claim each other's pods. The Service selects only the shared label. The limitation is that Kubernetes Services provide approximate endpoint balancing, not exact weighted routing by percentage.

</details>

<details>
<summary>A Deployment has <code>replicas: 6</code>, <code>maxSurge: 50%</code>, and <code>maxUnavailable: 0</code>. Three new pods are Pending because the cluster lacks resources, while six old pods still run. Why is the rollout stuck?</summary>

The rollout is stuck because the controller has reached the surge allowance and cannot remove old pods without violating `maxUnavailable: 0`. With six desired replicas, `maxSurge: 50%` permits three extra pods, giving nine total pods during the attempted rollout. Because the three new pods are Pending, none of them become available, so the controller has no permission to reduce the old set. The fix is to add capacity, or to allow a small unavailability budget if the service can tolerate it. A smaller surge does not help while no new pod fits.

</details>

<details>
<summary>You update a rolling Deployment and <code>kubectl rollout status</code> eventually succeeds, but users saw failures for the first 30 seconds of each new pod. Which missing mechanism best explains the failure?</summary>

A missing or ineffective readiness probe best explains the symptom. Kubernetes may mark a running container as ready before the application is actually able to serve requests, especially when the process starts quickly but performs initialization afterward. A correct readiness probe keeps normal Service traffic away from the pod until the application reports real serving readiness. `minReadySeconds` can add another buffer after the first successful readiness state, which helps catch early crashes.

</details>

<details>
<summary>In a blue/green setup, <code>kubectl patch svc myapp -p '{"spec":{"selector":{"version":"green"}}}'</code> succeeds, but <code>kubectl get endpointslices -l kubernetes.io/service-name=myapp</code> shows no addresses. What should you inspect first?</summary>

Inspect the labels on the green pods, not only the labels on the Deployment object. Services select pods through pod labels, and a label placed only on the Deployment metadata does not automatically become a pod template label. Check `spec.template.metadata.labels` on the green Deployment and compare it with the Service selector. Once the labels match and pods are Ready, the endpoint list should populate without recreating the Service.

</details>

<details>
<summary>You need to choose between rolling update and blue/green for a stateless API with strict rollback requirements and enough spare cluster capacity. Which strategy fits better, and what tradeoff are you accepting?</summary>

Blue/green fits better when strict rollback speed is the dominant requirement and spare capacity is available. Rolling update can be safe, but rollback usually proceeds through another rollout or undo operation, which has to start pods again. A selector patch only has to reach the nodes, although existing connections can stay on green for longer. The tradeoff is temporary resource cost because both blue and green environments run at the same time. You should still test green before switching, because blue/green moves all production traffic once the selector changes.

</details>

---

## Hands-On Exercise

Exercise scenario: you will implement rolling update, blue/green, canary, recreate, and readiness-aware rollout checks on a private Kubernetes {{exam-version ckad}} cluster. The commands use `nginx` images, because the `Server` header of each answer tells you which version served it. You need Bash, Docker, kind v0.33.0, a compatible kubectl, and access to Docker Hub. The hosted lab has its own instructions.

Write your prediction and your commands for each task before you open its solution. Run the tasks in order in one shell and finish with Cleanup.

### Setup

The first block creates the cluster, a namespace, and a `client` Pod that sends requests. It exports a private `KUBECONFIG`, so plain `kubectl` in this shell reaches only this cluster.

```bash
start_lab() {
  [[ -z ${lab_dir:-}${KUBECONFIG:-} ]] || { echo "Refused: this shell already has a lab or a KUBECONFIG. Run cleanup_lab or use a fresh shell." >&2; return 1; }
  lab_daemon=$(docker info --format '{{.ID}}') && [[ -n $lab_daemon ]] || { echo "Refused: Docker does not answer. Nothing was created." >&2; return 1; }
  lab_dir=$(mktemp -d /tmp/ckad-strategies.XXXXXXXX) || { lab_dir=; echo "Refused: cannot create a directory in /tmp." >&2; return 1; }
  lab_name=strategies-$(printf %s "${lab_dir##*.}" | tr '[:upper:]' '[:lower:]')
  if KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters | grep -Fxq "$lab_name"; then
    rmdir "$lab_dir"; lab_dir=
    echo "Refused: a cluster $lab_name exists already. Run start_lab again for a new name." >&2; return 1
  fi
  export KUBECONFIG=$lab_dir/config
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$lab_name" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    kubectl create namespace strategies &&
    kubectl config set-context --current --namespace=strategies &&
    kubectl run client --image=nginx:1.26 &&
    kubectl wait pod/client --for=condition=Ready --timeout=180s &&
    kubectl version || { echo "Setup failed. Run cleanup_lab, then start_lab again." >&2; return 1; }
}
cleanup_lab() {
  [[ -n ${lab_dir:-} ]] || { echo "Nothing to clean up."; return 0; }
  [[ $lab_dir == /tmp/ckad-strategies.???????? && $lab_name == strategies-???????? ]] || { echo "Refused: lab_dir or lab_name was changed. Nothing removed." >&2; return 1; }
  [[ $(docker info --format '{{.ID}}') == "$lab_daemon" ]] || { echo "Refused: Docker does not answer, or it is not the daemon that Setup used. Nothing removed." >&2; return 1; }
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$lab_name" --kubeconfig "$lab_dir/config" || { echo "Cluster $lab_name was not deleted. Run cleanup_lab again." >&2; return 1; }
  rm -r -- "$lab_dir" || { echo "Cannot remove $lab_dir. Check it, then run cleanup_lab again." >&2; return 1; }
  echo "Cleaned up $lab_name"
  unset lab_dir lab_name lab_daemon KUBECONFIG
}
start_lab
```

If Setup fails, read the message, run `cleanup_lab`, and start again. The second block defines the helpers. The exam has none of them: there you use `kubectl get endpointslices -l kubernetes.io/service-name=NAME` and `curl` from a Pod.

```bash
count() { sort | uniq -c | awk '{ print $1, $2 }' | paste -sd, -; }
# backends SERVICE: its ready Pods, counted per Deployment
backends() {
  kubectl get endpointslices -l "kubernetes.io/service-name=$1" \
    -o jsonpath='{range .items[*].endpoints[?(@.conditions.ready==true)]}{.targetRef.name}{"\n"}{end}' |
    sed -E 's/-[^-]+-[^-]+$//' | count
}
# tally SERVICE N: the nginx versions that answer N new connections
tally() {
  kubectl exec client -- sh -c 'for i in $(seq "$2"); do curl -so /dev/null -m 2 -w "%header{server}\n" "http://$1"; done; true' _ "$1" "$2" |
    sed -E 's/^$/failed/; s/^(nginx.[0-9]+\.[0-9]+).*/\1/' | count
}
# wait_for TEXT COMMAND...: repeat the command until it prints TEXT
wait_for() {
  local want=$1 got try; shift
  for try in {1..60}; do
    got=$("$@"); [[ $got != "$want" ]] || { echo "$got"; return 0; }
    sleep 1
  done
  echo "Gave up waiting for '$want'. Last output: '$got'" >&2; return 1
}
# measure NAME NOTE: update Deployment NAME to nginx:1.26 while a Pod keeps
# sending requests to Service NAME, then count the requests that failed
measure() {
  kubectl run load --image=nginx:1.26 --restart=Never --command -- sh -c \
    "while :; do curl -sfo /dev/null -m 2 http://$1 && echo ok || echo failed; sleep 0.1; done" &&
    kubectl wait pod/load --for=condition=Ready --timeout=60s || return 1
  until (( $(kubectl logs load | wc -l) >= 10 )); do sleep 1; done
  echo "$2, before the update: $(kubectl logs load | count)" | tee -a "$lab_dir/results"
  kubectl set image "deploy/$1" nginx=nginx:1.26 &&
    kubectl rollout status "deploy/$1" --timeout=180s &&
    wait_for "20 nginx/1.26" tally "$1" 20 || return 1
  echo "$2, in total: $(kubectl logs load | count)" | tee -a "$lab_dir/results"
  kubectl delete pod load --now
}
```

### Walkthrough

Blue/green deployment separates release preparation from traffic movement. The blue Deployment keeps serving production traffic while the green Deployment starts with the new image, the same replica count, and enough labels to identify it as a complete alternative environment. After green is healthy and tested, you patch the Service selector. That is one API change, which the EndpointSlice controller and then every node pick up shortly afterwards.

The rollback model is the main reason to spend the extra capacity. If the Service selector points to `version: green` and users report errors, you can patch it back to `version: blue` without rebuilding the old ReplicaSet. That does not mean blue/green removes all risk; a bad database migration, shared cache mutation, or irreversible external side effect can still make rollback hard. The strategy gives you a fast traffic switch, not a time machine.

Selector management is where most blue/green mistakes hide. You need one release label that tells blue from green, and that label is the part you change during the switch. A second, stable label such as `app` is optional, but without it a selector on `version` alone can catch Pods of another application. Services select Pods by labels, never Deployments by name.

You should also decide how long to keep the old environment after a successful switch. Keeping blue alive gives you a fast rollback path while metrics settle, but it consumes capacity and may continue holding connections, caches, or background work. Deleting blue immediately saves resources but turns rollback into a redeploy.

The steps below are one sequence. Run the exercise's [Setup](#setup) first: it creates a private cluster and the helpers `backends` (ready Pods of a Service per Deployment), `tally` (which nginx version answers new connections) and `wait_for` (repeat a command until it prints a given text).

### Step 1: Deploy Blue (Current)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-blue
spec:
  replicas: 3
  selector:
    matchLabels:
      app: myapp
      version: blue
  template:
    metadata:
      labels:
        app: myapp
        version: blue
    spec:
      containers:
      - name: app
        image: nginx:1.25
EOF
kubectl rollout status deploy/app-blue --timeout=180s
```

### Step 2: Create Service (Points to Blue)

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: myapp
spec:
  selector:
    app: myapp
    version: blue  # Points to blue
  ports:
  - port: 80
EOF
wait_for "3 app-blue" backends myapp
wait_for "20 nginx/1.25" tally myapp 20
```

### Step 3: Deploy Green (New Version)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-green
spec:
  replicas: 3
  selector:
    matchLabels:
      app: myapp
      version: green
  template:
    metadata:
      labels:
        app: myapp
        version: green
    spec:
      containers:
      - name: app
        image: nginx:1.26
EOF
kubectl rollout status deploy/app-green --timeout=180s
# A second Service reaches green directly; myapp still selects blue
kubectl expose deploy app-green --name=myapp-green --port=80
wait_for "20 nginx/1.26" tally myapp-green 20
tally myapp 20
```

Stop and think: suppose the direct test of green had failed here. What would you change, and which users would notice?

<details>
<summary>Check your reasoning</summary>

Fix or delete green and leave the Service `myapp` alone. No user notices, because `myapp` still selects blue: the last `tally` above printed only `nginx/1.25`.

</details>

### Step 4: Switch Traffic

```bash
kubectl patch svc myapp -p '{"spec":{"selector":{"version":"green"}}}'
wait_for "3 app-green" backends myapp
wait_for "20 nginx/1.26" tally myapp 20
```

The patch changes only `version`, not `app`. The API server validates the Service object, but it does not check that any Pod carries the labels, so a typo in the selector is accepted and leaves the Service without backends. Look at the EndpointSlices after every patch (`backends`, or `kubectl get endpointslices -l kubernetes.io/service-name=myapp`), and then send a request: a listed address does not prove that the application answers.

Changing a selector decides where new connections go. It does not close connections that already exist, so long-lived connections can stay on the old version after the switch.

### Step 5: Go Back, Then Finish

Practise the way back while blue still runs. Then return to green, and delete blue only when the Service no longer uses it.

```bash
kubectl patch svc myapp -p '{"spec":{"selector":{"version":"blue"}}}'
wait_for "20 nginx/1.25" tally myapp 20
kubectl patch svc myapp -p '{"spec":{"selector":{"version":"green"}}}'
wait_for "3 app-green" backends myapp
wait_for "20 nginx/1.26" tally myapp 20
# Blue is idle now
kubectl delete deploy app-blue
tally myapp 20
# Clean up the walkthrough
kubectl delete svc/myapp svc/myapp-green deploy/app-green
```

A common trap in imperative versions of this task is `kubectl label deploy app-blue version=blue`. It labels the Deployment object, not its Pods. The label belongs in `spec.template.metadata.labels`, and adding it there to a running Deployment starts a rollout. Task 6 practises that.

---

### Walkthrough

A Kubernetes-native canary usually uses two Deployments and one Service. The stable Deployment and canary Deployment share one label that the Service selects, while each Deployment also keeps its own track label for management. The usual proxy modes pick a backend for each new connection, so the canary's share follows its share of the ready Pods: one of ten is about 10%, one of six about 17%.

That share holds only on average and only roughly. It counts connections, not requests or users: a client that reuses one connection stays on one Pod, and session affinity pins clients as well. Exact percentages or header-based routing need something beyond a Deployment and a Service, such as a [Gateway API HTTPRoute with weights](https://v1-37.docs.kubernetes.io/docs/tutorials/stateless-application/canary-deployment/#splitting-traffic-using-httproute-optional) and a controller that implements it.

A canary also needs a promotion rule. "Run it for a while" is not a rule; it is a hope. Even in a simple lab, decide what signal would make you continue, pause, or roll back. That signal might be pod readiness, absence of restarts, stable latency from a smoke test, or application metrics in a real environment. Kubernetes gives you the mechanical split, but you still own the decision about whether the new version is healthy enough to receive more traffic.

The split between stable and canary Deployments gives you separate controls. You can scale canary up without changing the stable image, scale canary down without touching stable, and inspect canary logs independently through its track label. One Deployment normally converges toward one pod template; two Deployments keep both tracks visible.

This walkthrough is again one sequence in the cluster from [Setup](#setup). It uses its own label, `app: shop`, so that no Pod of another walkthrough joins the Service.

### Stable Deployment (Nine Replicas)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-stable
spec:
  replicas: 9
  selector:
    matchLabels:
      app: shop
      track: stable
  template:
    metadata:
      labels:
        app: shop
        track: stable
    spec:
      containers:
      - name: app
        image: nginx:1.25
EOF
kubectl rollout status deploy/app-stable --timeout=180s
```

### Canary Deployment (One Replica)

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-canary
spec:
  replicas: 1
  selector:
    matchLabels:
      app: shop
      track: canary
  template:
    metadata:
      labels:
        app: shop
        track: canary
    spec:
      containers:
      - name: app
        image: nginx:1.26
EOF
kubectl rollout status deploy/app-canary --timeout=180s
```

Stop and think: the Service below selects only `app: shop`. How many of 100 new connections do you expect on the canary? What would change if the canary Pod were not Ready?

### Service (Routes to Both)

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector:
    app: shop  # Matches both stable and canary
  ports:
  - port: 80
EOF
wait_for "1 app-canary,9 app-stable" backends shop
tally shop 100
```

<details>
<summary>Check your prediction</summary>

About ten, and rarely exactly ten. Run `tally shop 100` again and the number changes. A canary Pod that is not Ready gets no normal Service traffic, although its Deployment exists and still asks for one replica.

</details>

### Abort, Then Promote

First stop the canary, as you would after a bad signal. Until you update stable, this returns all new connections to the old version. It does not undo what requests on the canary already changed.

```bash
kubectl scale deploy app-canary --replicas=0
wait_for "9 app-stable" backends shop
wait_for "20 nginx/1.25" tally shop 20
```

Now assume the next attempt looks healthy. Each stage waits for Ready Pods before the other track shrinks. Work out the canary's share of each stage before you run it.

```bash
# Stage 1
kubectl scale deploy app-canary --replicas=3
wait_for "3 app-canary,9 app-stable" backends shop
tally shop 100
# Stage 2
kubectl scale deploy app-canary --replicas=5
wait_for "5 app-canary,9 app-stable" backends shop
kubectl scale deploy app-stable --replicas=5
wait_for "5 app-canary,5 app-stable" backends shop
tally shop 100
# Promote: bring stable back to nine replicas, then update it
kubectl scale deploy app-stable --replicas=9
kubectl rollout status deploy/app-stable --timeout=180s
kubectl set image deploy/app-stable app=nginx:1.26
kubectl rollout status deploy/app-stable --timeout=180s
wait_for "5 app-canary,9 app-stable" backends shop
kubectl delete deploy app-canary
wait_for "9 app-stable" backends shop
wait_for "20 nginx/1.26" tally shop 20
# Clean up the walkthrough
kubectl delete svc/shop deploy/app-stable
```

Stage 1 is 3 of 12 Pods, or 25%, because the nine stable Pods still count. Stage 2 is 5 of 10. Always divide by the total number of ready Pods. After stable runs the new image, deleting the canary is no longer a way back; you would need `kubectl rollout undo deploy/app-stable`.

Canary ratios can drift when other controllers change replica counts. A HorizontalPodAutoscaler on stable, a manual scale on canary, or unavailable pods in either track changes the ready endpoint pool that the Service sees. That is why a canary rollout should include observation after each scaling step rather than only the intended math. Counting ready backends shows the possible split; only measured requests or metrics show the real one.

---

### Task 1: Rolling Update with Conservative Parameters

Create a Deployment `rolling-demo` with four `nginx:1.25` replicas, `maxSurge: 1`, `maxUnavailable: 0`, and `minReadySeconds: 5`, which slows the exchange enough to watch it. Update it to `nginx:1.26` and list its ReplicaSets while the update runs. Predict first: how many replicas do both ReplicaSets request together at most?

<details>
<summary>Solution for the update</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rolling-demo
spec:
  replicas: 4
  minReadySeconds: 5
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: rolling
  template:
    metadata:
      labels:
        app: rolling
    spec:
      containers:
      - name: nginx
        image: nginx:1.25
EOF
kubectl rollout status deploy/rolling-demo --timeout=180s
kubectl set image deploy/rolling-demo nginx=nginx:1.26
kubectl wait deploy/rolling-demo --for=jsonpath='{.status.updatedReplicas}'=1 --timeout=60s
kubectl get rs -l app=rolling -o custom-columns=IMAGE:.spec.template.spec.containers[0].image,DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas
kubectl rollout status deploy/rolling-demo --timeout=180s
kubectl get deploy rolling-demo
kubectl delete deploy rolling-demo
```

The list shows four replicas for the old image and one for the new one: five is the budget. Until the new Pod has been ready for five seconds, it is not available, so no old Pod may go. `kubectl get pods` can show more than five, because terminating Pods no longer count against the budget.

</details>

Now see the same budget on a cluster without room. Create `drill1` imperatively with four `nginx:1.25` replicas, patch in the same surge and unavailability values, and check the stored strategy before you update: a valid patch can still express the wrong budget. Then request 1000 CPUs per Pod with `kubectl set resources`. Predict how many Pods keep running, and whether a smaller surge would help.

<details>
<summary>Solution for the full cluster</summary>

```bash
kubectl create deploy drill1 --image=nginx:1.25 --replicas=4
kubectl patch deploy drill1 -p '{"spec":{"strategy":{"type":"RollingUpdate","rollingUpdate":{"maxSurge":1,"maxUnavailable":0}}}}'
kubectl get deploy drill1 -o jsonpath='{.spec.strategy}{"\n"}'
kubectl rollout status deploy/drill1 --timeout=180s
kubectl set resources deploy/drill1 --requests=cpu=1000
kubectl rollout status deploy/drill1 --timeout=15s || echo "Not finished after 15 seconds"
kubectl get deploy drill1
kubectl get events --field-selector=reason=FailedScheduling
kubectl rollout undo deploy/drill1
kubectl rollout status deploy/drill1 --timeout=180s
kubectl delete deploy drill1
```

`READY 4/4` and `UP-TO-DATE 1`: the four old Pods stay, and the one new Pod is Pending with `Insufficient cpu`. A smaller surge does not help, since the update needs room for at least one more Pod as long as none may be unavailable. More capacity or an unavailability budget would help. Here the request is the fault, so you undo it.

</details>

### Task 2: Blue/Green Deployment and Rollback

Create Deployments `blue` (`nginx:1.25`) and `green` (`nginx:1.26`) with three replicas each and the labels `app: demo` and `version: blue` or `version: green`. Point a Service `demo-svc` at blue. Move new connections to green, check the backends and the answers, then return to blue as if green had failed. At the end, remove the Deployment that no longer serves, and show that the Service still answers.

<details>
<summary>Solution</summary>

```bash
# release NAME TAG: one Deployment per color, equal except for label and image
release() {
  kubectl create -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: $1
spec:
  replicas: 3
  selector:
    matchLabels: {app: demo, version: $1}
  template:
    metadata:
      labels: {app: demo, version: $1}
    spec:
      containers:
      - name: nginx
        image: nginx:$2
EOF
}
release blue 1.25
release green 1.26
kubectl rollout status deploy/blue --timeout=180s
kubectl rollout status deploy/green --timeout=180s
kubectl create service clusterip demo-svc --tcp=80
kubectl set selector svc demo-svc app=demo,version=blue
wait_for "3 blue" backends demo-svc
wait_for "20 nginx/1.25" tally demo-svc 20
# Switch to green
kubectl patch svc demo-svc -p '{"spec":{"selector":{"version":"green"}}}'
wait_for "3 green" backends demo-svc
wait_for "20 nginx/1.26" tally demo-svc 20
# Return to blue
kubectl patch svc demo-svc -p '{"spec":{"selector":{"version":"blue"}}}'
wait_for "3 blue" backends demo-svc
wait_for "20 nginx/1.25" tally demo-svc 20
# Green is idle now
kubectl delete deploy green
tally demo-svc 20
kubectl delete svc/demo-svc deploy/blue
```

`backends` names the Deployment behind the Service after each patch, and `tally` shows that new connections followed. Right after a patch, a few answers can still come from the previous color, which is why the solution waits. If `backends` prints nothing, compare the Service selector with the labels of the Pods, not of the Deployment.

</details>

### Task 3: Native Canary by Replica Ratio

Create Deployments `stable` (`nginx:1.25`, nine replicas) and `canary` (`nginx:1.26`, one replica). Both Pod templates share `app: canary-demo` and differ in a `track` label. Expose both through one Service `canary-svc` and count the answers to 100 connections. Move to three canary and seven stable replicas and count again. Then finish with ten canary replicas and no stable ones. Before each count, write down the share you expect. Decide what must be true before you scale stable to zero.

<details>
<summary>Solution</summary>

```bash
# track NAME REPLICAS TAG: one Deployment per track
track() {
  kubectl create -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: $1
spec:
  replicas: $2
  selector:
    matchLabels: {app: canary-demo, track: $1}
  template:
    metadata:
      labels: {app: canary-demo, track: $1}
    spec:
      containers:
      - name: nginx
        image: nginx:$3
EOF
}
track stable 9 1.25
track canary 1 1.26
kubectl create service clusterip canary-svc --tcp=80
kubectl set selector svc canary-svc app=canary-demo
wait_for "1 canary,9 stable" backends canary-svc
tally canary-svc 100
# Three canary, seven stable
kubectl scale deploy canary --replicas=3
kubectl rollout status deploy/canary --timeout=180s
kubectl scale deploy stable --replicas=7
wait_for "3 canary,7 stable" backends canary-svc
tally canary-svc 100
# Ten canary replicas must be ready before stable goes
kubectl scale deploy canary --replicas=10
wait_for "10 canary,7 stable" backends canary-svc
kubectl scale deploy stable --replicas=0
wait_for "10 canary" backends canary-svc
wait_for "20 nginx/1.26" tally canary-svc 20
kubectl delete svc/canary-svc deploy/stable deploy/canary
```

Expect roughly 10 and then roughly 30 answers from `nginx/1.26`, with visible spread between runs. The backend counts are exact; the traffic share is not.

</details>

### Task 4: Recreate Strategy Drill

Create `drill2` with three `nginx:1.25` replicas and `strategy.type: Recreate`, and expose it as a Service on port 80. Predict in which order the two ReplicaSets are scaled, and what a client sees meanwhile. Then run `measure drill2 "Recreate"`, and find the order in the events of the Deployment.

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: drill2
spec:
  replicas: 3
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: drill2
  template:
    metadata:
      labels:
        app: drill2
    spec:
      containers:
      - name: nginx
        image: nginx:1.25
EOF
kubectl rollout status deploy/drill2 --timeout=180s
kubectl expose deploy drill2 --port=80
wait_for "20 nginx/1.25" tally drill2 20
measure drill2 "Recreate"
kubectl describe deploy drill2 | grep Scaled
kubectl delete svc/drill2 deploy/drill2
```

The events show the old ReplicaSet going from 3 to 0 before the new one goes from 0 to 3. Between the two, no Pod can answer, so some requests fail. That is acceptable only when overlap is more dangerous than an interruption.

</details>

### Task 5: Measure a Rollout With and Without a Readiness Probe

This Deployment imitates an application that needs ten seconds before it listens. Save it as `"$lab_dir/drill5.yaml"`. Its `preStop` pause keeps an old Pod serving for five seconds while the nodes stop sending it new connections, which removes one other cause of failed requests.

```bash
cat > "$lab_dir/drill5.yaml" <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: drill5
spec:
  replicas: 3
  strategy:
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: drill5
  template:
    metadata:
      labels:
        app: drill5
    spec:
      containers:
      - name: nginx
        image: nginx:1.25
        command: ["sh", "-c", "sleep 10; exec nginx -g 'daemon off;'"]
        lifecycle:
          preStop:
            sleep:
              seconds: 5
EOF
```

Create it with a Service `drill5` on port 80, wait until it answers, and run `measure drill5 "No probe"`. Then add an HTTP readiness probe for `/` on port 80 with a period of one second, set the image back to `nginx:1.25`, wait again, and run `measure drill5 "Probe"`. Predict both failure counts first: `maxUnavailable` is 0 in both runs.

<details>
<summary>Solution</summary>

```bash
kubectl create -f "$lab_dir/drill5.yaml"
kubectl expose deploy drill5 --port=80
wait_for "20 nginx/1.25" tally drill5 20
measure drill5 "No probe"
kubectl patch deploy drill5 -p '{"spec":{"template":{"spec":{"containers":[{"name":"nginx","image":"nginx:1.25","readinessProbe":{"httpGet":{"path":"/","port":80},"periodSeconds":1}}]}}}}'
kubectl rollout status deploy/drill5 --timeout=180s
wait_for "20 nginx/1.25" tally drill5 20
measure drill5 "Probe"
cat "$lab_dir/results"
kubectl delete svc/drill5 deploy/drill5
```

RESULT PENDING MEASUREMENT.

</details>

### Task 6: Complete Deployment Strategy Scenario

Start from a Service that knows only one Deployment. Create `prod` (`nginx:1.25`, five replicas), expose it as `production`, and create `canary` (`nginx:1.26`, one replica). The Pods of both need a common label `release: production` before the Service can select them together. Put the steps in an order in which the Service never loses its backends, and state the canary's share. Then test the canary, move to three and three replicas, and finish with five canary replicas alone.

<details>
<summary>Solution</summary>

```bash
kubectl create deploy prod --image=nginx:1.25 --replicas=5
kubectl expose deploy prod --name=production --port=80
kubectl create deploy canary --image=nginx:1.26 --replicas=1
# Label the Pods first and wait; the Service still selects app=prod
kubectl patch deploy prod -p '{"spec":{"template":{"metadata":{"labels":{"release":"production"}}}}}'
kubectl patch deploy canary -p '{"spec":{"template":{"metadata":{"labels":{"release":"production"}}}}}'
kubectl rollout status deploy/prod --timeout=180s
kubectl rollout status deploy/canary --timeout=180s
kubectl set selector svc production release=production
wait_for "1 canary,5 prod" backends production
# Send traffic, then read what the canary logged
tally production 100
kubectl logs -l app=canary --tail=3
# Three and three
kubectl scale deploy canary --replicas=3
kubectl rollout status deploy/canary --timeout=180s
kubectl scale deploy prod --replicas=3
wait_for "3 canary,3 prod" backends production
tally production 100
# Five canary replicas alone
kubectl scale deploy canary --replicas=5
wait_for "5 canary,3 prod" backends production
kubectl scale deploy prod --replicas=0
wait_for "5 canary" backends production
wait_for "20 nginx/1.26" tally production 20
kubectl delete svc/production deploy/prod deploy/canary
```

One of six Pods is about 17%. For about 10% you would need nine `prod` replicas. If you change the selector before the labeled Pods are ready, the Service can select no Pod at all for a while. If a Pod is missing from `backends`, compare `kubectl get pods --show-labels` with the selector. A restart does not repair a wrong label, because the new Pods come from the same template.

</details>

### Calibration

```bash
kubectl create -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: pg
spec:
  replicas: 1
  strategy: {type: Recreate}
  selector: {matchLabels: {app: pg}}
  template:
    metadata: {labels: {app: pg}}
    spec:
      containers:
      - name: postgres
        image: postgres:16
        env:
        - {name: POSTGRES_PASSWORD, value: example-only}
        readinessProbe: {exec: {command: [pg_isready]}, periodSeconds: 1}
EOF
kubectl rollout status deploy/pg --timeout=180s
kubectl delete deploy pg
kubectl run notready --image=nginx:1.26 --labels=app=nr --overrides='{"spec":{"containers":[{"name":"notready","image":"nginx:1.26","readinessProbe":{"httpGet":{"path":"/none","port":80}}}]}}'
kubectl expose pod notready --port=80
sleep 15
kubectl get endpointslices -l kubernetes.io/service-name=notready
kubectl get endpointslices -l kubernetes.io/service-name=notready -o jsonpath='{.items[*].endpoints}{"\n"}'
echo "backends: <$(backends notready)>"
kubectl delete svc/notready pod/notready
```

```bash
probe='"readinessProbe":{"httpGet":{"path":"/","port":80},"periodSeconds":1}'
for n in 1 2 3 4 5; do
  kubectl create -f "$lab_dir/drill5.yaml"
  kubectl expose deploy drill5 --port=80
  wait_for "20 nginx/1.25" tally drill5 20
  measure drill5 "CAL no-probe $n"
  kubectl patch deploy drill5 -p "{\"spec\":{\"template\":{\"spec\":{\"containers\":[{\"name\":\"nginx\",\"image\":\"nginx:1.25\",$probe}]}}}}"
  kubectl rollout status deploy/drill5 --timeout=180s
  wait_for "20 nginx/1.25" tally drill5 20
  measure drill5 "CAL probe $n"
  kubectl delete svc/drill5 deploy/drill5 --cascade=foreground
done
for n in 1 2 3; do
  kubectl create -f "$lab_dir/drill5.yaml"
  kubectl expose deploy drill5 --port=80
  kubectl patch deploy drill5 -p "{\"spec\":{\"template\":{\"spec\":{\"containers\":[{\"name\":\"nginx\",\"image\":\"nginx:1.25\",\"lifecycle\":null,$probe}]}}}}"
  kubectl rollout status deploy/drill5 --timeout=180s
  wait_for "20 nginx/1.25" tally drill5 20
  measure drill5 "CAL probe-no-prestop $n"
  kubectl delete svc/drill5 deploy/drill5 --cascade=foreground
done
for n in 1 2 3 4 5; do
  kubectl create deploy drill2 --image=nginx:1.25 --replicas=3
  kubectl patch deploy drill2 -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'
  kubectl rollout status deploy/drill2 --timeout=180s
  kubectl expose deploy drill2 --port=80
  wait_for "20 nginx/1.25" tally drill2 20
  measure drill2 "CAL recreate $n"
  kubectl describe deploy drill2 | grep Scaled
  kubectl delete svc/drill2 deploy/drill2 --cascade=foreground
done
cat "$lab_dir/results"
```

### Cleanup

Delete the cluster and the lab directory. A second call shows that nothing is left.

```bash
cleanup_lab
cleanup_lab
```

### Success Criteria

- [ ] You implemented a rolling update with `maxSurge: 1` and `maxUnavailable: 0`, then explained why spare capacity matters.
- [ ] You switched a Service from blue to green and back again by patching selectors, then checked backends and answers.
- [ ] You built a native canary where one Service selected stable and canary pods through a shared label, and named its real share.
- [ ] You observed that `Recreate` avoids mixed versions by accepting downtime.
- [ ] You measured failed requests with and without a readiness probe, and can say what the result does not prove.
- [ ] You cleaned up all Deployments and Services created during the exercise.

---

## Learner check

Four desired replicas, `maxSurge: 1`, `maxUnavailable: 0`: during an update, `kubectl get pods` lists seven Pods. Did the controller exceed its budget? Say what you would check before you answer.

<details>
<summary>Check your reasoning</summary>

Not necessarily. The budget allows five active Pods. Pods that are terminating no longer count, but the listing still shows them until they are gone. Check the `STATUS` column for `Terminating`, and add up the desired replicas of the ReplicaSets with `kubectl get rs`.

</details>

---

## Sources

- [Kubernetes Documentation: Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes Documentation: Performing a Rolling Update](https://v1-37.docs.kubernetes.io/docs/tutorials/kubernetes-basics/update/update-intro/)
- [Kubernetes Documentation: Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes Documentation: EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Kubernetes Documentation: Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)
- [Kubernetes Documentation: Deploy a Release Using a Canary Deployment](https://v1-37.docs.kubernetes.io/docs/tutorials/stateless-application/canary-deployment/)
- [Kubernetes Documentation: Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/)
- [Kubernetes Documentation: Configure Liveness, Readiness and Startup Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
- [Kubernetes Documentation: Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Kubernetes Documentation: Termination of Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/)
- [Kubernetes Documentation: ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Kubernetes Documentation: kubectl set image](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/)
- [Kubernetes Documentation: kubectl rollout status](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/)
- [Kubernetes Documentation: kubectl patch](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/)
- [Kubernetes Documentation: kubectl scale](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)

## Next Module

[Module 2.5: Choose and Use the Right Workload Resource](../module-2.5-workload-resources/) - Compare Deployment, ReplicaSet, StatefulSet, DaemonSet, Job, and CronJob guarantees, decision rules, and fast CLI patterns before taking the Part 2 Cumulative Quiz.
