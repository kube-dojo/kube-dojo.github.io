# Draft pack: CKA 2.1: Pods Deep-Dive

**A draft for comparison, not a published pack.** It follows the size rule proposed in the [coverage review](../coverage-review-2026-12.md). The present pack is [`src/data/daily/cka-module-2.1.ts`](../../../src/data/daily/cka-module-2.1.ts); the lesson is [here](../../../src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.1-pods.md).

| | Present pack | This draft |
|---|---|---|
| Units | 8 | 23 (8 kept, 15 new), as parts of 11 and 12 |
| Questions | 8 | 47 (8 kept, 39 new) |
| Questions that show or ask for a command, YAML or output | 1 | 16 |

The lesson needs 23 units, more than the proposed limit of 12, so it is marked for splitting. The two parts below show where it
divides. Two things need a decision before this could be published: the accepted lesson says "8 units" in its text (rule G6), and the
player allows one pack per lesson. The claim IDs name accepted claims of the lesson to build on. The claim map per question, the source
links and the new unit ids belong to the pack PR.

## Part A: create, observe and diagnose a Pod (11 units)

### 1. Requests Place the Pod, Limits Bound It (kept, question added)

Outcome: implement Pods. Lesson section: Creating Pods Quickly Without Losing Control.

Unit `cka-2-1-r2-requests-and-limits` keeps its idea, example and first question as they are: Which of two Pods fits a node with 600Mi of memory not yet requested?

**Question 2.** A container has a memory limit of 128Mi and a CPU limit of 200m. Under load it needs more than both. What happens to it?

- It is throttled for memory and may be killed for CPU use.<br>It is the other way round. CPU use can be slowed down, but memory already in use cannot, so going over the memory limit can end the container.
- **Right:** It is throttled for CPU and may be killed for memory use.<br>A limit is a runtime boundary. Over the CPU limit the container is slowed; over the memory limit it can be killed, and the reason reads `OOMKilled`.
- It is moved to another node that has more CPU and memory free.<br>A Pod is never moved to another node. The limits apply where the container runs.

### 2. Let kubectl Write the First Draft (new)

Outcome: implement Pods. Lesson section: Creating Pods Quickly Without Losing Control. Claims to build on: C0115-0115, C0118-0131.

An exam task asks for a Pod with a label, a port and a probe. Typing the whole manifest from memory costs time and invites indentation mistakes. Let `kubectl run` write the frame. With `--dry-run=client -o yaml` it prints a valid Pod manifest and creates nothing; `> pod.yaml` puts the output in a file. Flags such as `--labels`, `--port` and `--env` fill in the simple fields. You add the rest, such as probes and resources, in the file, and then run `kubectl apply -f pod.yaml`. Do it in that order, because most fields of a running Pod cannot be changed later.

**Example: From task to file**

```bash
kubectl run web --image=nginx:1.30 --labels=app=web --port=80 \
  --dry-run=client -o yaml > pod.yaml
# edit pod.yaml: add the readinessProbe
kubectl apply -f pod.yaml
```

The command produces the frame, you add the one field that has no flag, and only the last line creates the Pod.

**Question 1.** You need a Pod `web` with a readiness probe. You want a file to edit first, and nothing created yet. Which command do you run?

- **Right:** `kubectl run web --image=nginx:1.30 --dry-run=client -o yaml > pod.yaml`<br>The client-side dry run prints the manifest without creating the Pod, and the redirect saves it for editing.
- `kubectl run web --image=nginx:1.30 --restart=Always -o yaml > pod.yaml`<br>Without `--dry-run=client` this creates the Pod and also prints it. The probe then comes too late.
- `kubectl get pod web --output=yaml --ignore-not-found > pod.yaml`<br>`get` reads an object that exists. There is no Pod `web` yet, so the file stays empty.

**Question 2.** You generated `pod.yaml` with `kubectl run ... --dry-run=client -o yaml`. The task also asks for a liveness probe. What do you do next?

- Apply the file, then add the probe with `kubectl edit`.<br>Probes are among the fields that cannot be changed on an existing Pod, so the edit is refused.
- **Right:** Add the probe to the file, then apply it.<br>The generated file is a starting point. Complete it before the Pod exists, while every field can still be set.
- Run `kubectl run` again and pass the probe as a flag.<br>`kubectl run` has flags for simple fields such as labels and ports. A probe is written in the YAML.

### 3. What You Can Change on a Running Pod (new)

Outcome: implement Pods. Lesson section: Creating Pods Quickly Without Losing Control. Claims to build on: C0191-0191.

You notice a mistake in a Pod that is already running, and the fastest repair depends on the field. Most of a Pod’s spec is fixed once the Pod exists. The image is an important exception: `kubectl set image` changes it in place. Labels can change too, because they are metadata. Environment variables, ports and volumes cannot: `kubectl edit` refuses and saves your edited copy in a temporary file. For a Pod you created directly, `kubectl replace --force -f` with that file deletes the old Pod and creates the corrected one. If a Deployment owns the Pod, change the Deployment’s template instead.

**Example: Two repairs for Pod web**

```bash
# wrong image tag: allowed in place
kubectl set image pod/web web=nginx:1.30
# missing environment variable: replace the Pod
kubectl replace --force -f /tmp/kubectl-edit-1234.yaml
```

The first command keeps the Pod and changes one field; the second deletes it and creates a new one from the saved edit.

**Question 1.** You add an environment variable to the standalone Pod `web` with `kubectl edit`. It answers that pod updates may not change this field and names a file in `/tmp`. What finishes the task fastest?

- **Right:** `kubectl replace --force -f` with the file it named<br>The saved file holds your edit. A forced replace deletes the old Pod and creates a new one from that file.
- `kubectl apply -f` with the file that it named<br>Apply would try the same forbidden change on the existing Pod and be refused again.
- `kubectl edit pod web` again, then save the file twice<br>The refusal is a rule of the API, not a failed save. A second attempt gets the same answer.

**Question 2.** The standalone Pod `web` shows `ImagePullBackOff` because its tag has a typo. Its container is also called `web`. What is the shortest correct repair?

- Delete the Pod and write its manifest again.<br>This works but takes longer. The image is one of the few spec fields you can change in place.
- **Right:** `kubectl set image pod/web web=nginx:1.30`<br>The image of an existing Pod can be changed. The kubelet then pulls the corrected image for the same Pod.
- `kubectl annotate pod web image=nginx:1.30`<br>This adds a note that happens to be called `image`. The container’s image stays the same.

### 4. Security Settings Have Two Places (new)

Outcome: implement Pods. Lesson section: Creating Pods Quickly Without Losing Control. Claims to build on: C0193-0193, C0196-0210, C0213-0213, C0734-0734.

A task asks for a Pod that runs as user 1000 and cannot write to its root filesystem, and each setting has its place in the YAML. `spec.securityContext` holds defaults for the whole Pod, such as `runAsUser` and `fsGroup`. The `securityContext` inside a container holds settings for that container, such as `allowPrivilegeEscalation` and `readOnlyRootFilesystem`. These settings also change how a failure looks. The container starts normally, and only later does the application fail, when it tries to write where it may not. So read the container’s state and logs before you suspect the network.

**Example: One Pod, two levels**

```yaml
spec:
  securityContext:                     # the whole Pod
    runAsUser: 1000
    fsGroup: 2000
  containers:
  - name: myapp
    image: busybox:1.38.0
    securityContext:                   # this container
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
```

The user and group apply to every container in the Pod; the two restrictions apply only to `myapp`.

**Question 1.** A task asks for user 1000 and a read-only root filesystem. Which line of this manifest is in the wrong place?

```text
spec:
  securityContext:
    runAsUser: 1000
    readOnlyRootFilesystem: true
  containers:
  - name: app
    image: busybox:1.38.0
```

- `runAsUser`, which belongs inside the container<br>`runAsUser` may stand at Pod level, where it is the default for all containers.
- **Right:** `readOnlyRootFilesystem`, which belongs inside the container<br>This is a setting of one container, so it goes into the `securityContext` under `- name: app`.
- `image`, which belongs below the `securityContext` of the Pod<br>The image is a field of the container itself and is where it should be.

**Question 2.** A Pod’s container has `readOnlyRootFilesystem: true`. The container was created and started, but nothing answers on the application’s port. What do you check first?

- The Service’s selector, because the port gives no answer to clients.<br>A Service only passes traffic on. If the application never opened its port, a correct selector does not help.
- The node’s free memory, because the Pod was scheduled.<br>A scheduled and started container has already passed placement. Nothing here points to memory.
- **Right:** The container’s state and logs, because a write may have failed.<br>An application that cannot write a file it needs may stop before it listens. Its state and logs show that.

### 5. Phase Is Not the STATUS Column (kept, question added)

Outcome: evaluate restart, phase and termination. Lesson section: Lifecycle, Status, and Termination.

Unit `cka-2-1-r2-phase-during-crash-loop` keeps its idea, example and first question as they are: Which phase does a Pod report during `ImagePullBackOff`?

**Question 2.** A Pod’s only container starts, crashes and is restarted again and again. STATUS shows `CrashLoopBackOff`. Which phase does the Pod report?

- Pending, because the container is waiting to start.<br>Pending is the time before the containers were first set up. This one has already run and is being restarted.
- Failed, because the container keeps on crashing.<br>Failed needs containers that have ended and will not be restarted. Here the restarts go on.
- **Right:** Running, because the container is being restarted.<br>A Pod whose container is starting or restarting stays in the phase Running. STATUS shows the waiting reason instead.

### 6. Restart Policy Meets the Exit Code (kept, question added)

Outcome: evaluate restart, phase and termination. Lesson section: Lifecycle, Status, and Termination.

Unit `cka-2-1-r2-restart-policy` keeps its idea, example and first question as they are: What happens under `Never` after exit code 1?

**Question 2.** A Pod with `restartPolicy: Always` runs a script that finishes its work and exits with code 0. What do you see after a few minutes?

- **Right:** RESTARTS goes up, because each exit leads to a restart.<br>`Always` restarts after any exit, also a successful one. A script that ends needs `OnFailure` or `Never`.
- The Pod reaches Succeeded, because the exit code was 0.<br>That happens under `OnFailure` or `Never`. Under `Always` the container is started again.
- RESTARTS stays at 0, because no container in the Pod has failed.<br>The exit code matters to `OnFailure`. `Always` does not look at it.

### 7. What Happens When You Delete a Pod (kept, variants added)

Outcome: evaluate restart, phase and termination. Lesson section: Lifecycle, Status, and Termination.

Unit `cka-2-1-r2-graceful-termination` keeps its idea, example and first question about an application that ignores the stop signal with `--grace-period=5`. Both added questions are variants of that question. Use the deletion mode and the evidence you have to infer when the application stops on the node.

**Question 2.** You delete a Pod with a 30-second grace period and a preStop hook that takes 20 seconds. The application ignores its stop signal. How long after that signal should you expect the kubelet to force the application to stop?

- About 30 seconds, because the hook has its own time.<br>The hook has no separate time. It uses up part of the same grace period.
- About 50 seconds, because the two times are added.<br>Nothing is added. The grace period covers the hook and the shutdown of the application together.
- **Right:** About 10 seconds, because the hook used up 20 of them.<br>The preStop hook runs first and counts against the same 30 seconds, so 10 are left.

**Question 3.** A Pod hangs in `Terminating`. You run `kubectl delete pod db --grace-period=0 --force`, and the Pod disappears from the list. What can you infer about when the application stops on the node?

- It stopped by the time the Pod disappeared.<br>A forced deletion removes the object without waiting for the kubelet to confirm that the containers stopped.
- **Right:** The list gives no confirmed stop time.<br>The API server removed the object immediately. The application can still be running on the node.
- It stops after the normal 30-second grace period.<br>The explicit zero overrides the default grace period. You still need evidence from the node to know when the application stopped.

### 8. Running, but Not Ready (new)

Outcome: diagnose Pod failures. Lesson section: Lifecycle, Status, and Termination. Claims to build on: C0107-0107, C0270-0270, C0656-0656.

`STATUS Running` looks healthy, so it is easy to miss the column before it. READY counts containers: `1/2` means that one of two is ready. App containers and native sidecars count, and the whole Pod is ready only when all of them are. Until then a normal Service sends it no new traffic. A failed readiness probe restarts nothing, so RESTARTS can stay at 0. To find the container, read the Pod’s conditions. The condition `ContainersReady` is `False`, and its message names the unready one. Then look at the probe events of that container.

**Example: Read the column, then the condition**

```text
NAME     READY   STATUS    RESTARTS   AGE
webapp   1/2     Running   0          5m

ContainersReady=False  ContainersNotReady
message: containers with unready status: [web]
```

Two containers run, `web` is the one that is not ready, and nothing was restarted.

**Question 1.** Users cannot reach `shop` through its Service. The Pod has one container with a readiness probe. What does this line tell you?

```text
NAME   READY   STATUS    RESTARTS   AGE
shop   0/1     Running   0          12m
```

- **Right:** The container runs, but its readiness probe does not pass.<br>`0/1` with `Running` means that the container is alive and not ready. A normal Service leaves such a Pod out.
- The container has crashed and is now waiting for its next restart.<br>A crash would raise RESTARTS and usually show a waiting reason in STATUS.
- The Pod has no node yet, so its container cannot start.<br>A Pod without a node is Pending. This one is Running.

**Question 2.** A Pod with a web container and a log-shipping native sidecar shows `1/2 Running`. The web container answers requests correctly inside the Pod. What do you check next?

- The web container’s logs, because it is the one that gets traffic.<br>The web container works. The count says that one container is not ready, and it can be the other one.
- **Right:** The sidecar’s readiness, because it counts for the Pod too.<br>Native sidecars count toward READY. One unready helper keeps the whole Pod out of the Service.
- The node’s capacity, because half of the Pod is missing.<br>All containers of a Pod are placed on a node together. A capacity problem would leave the Pod Pending.

### 9. Pick a Command That Can Answer (kept, question added)

Outcome: diagnose Pod failures. Lesson section: Debugging Pods from Symptom to Evidence.

Unit `cka-2-1-r2-pick-the-command` keeps its idea, example and first question as they are: What do you run first for `ImagePullBackOff`?

**Question 2.** A Pod has been Pending for five minutes, and `kubectl get pod -o wide` shows `<none>` under NODE. What do you look for in `kubectl describe pod`?

- A pull event that names a wrong image or tag<br>An image is pulled on a node. This Pod has no node yet, so there was no pull.
- **Right:** A scheduling event that names what is missing<br>Without a node the Pod is still waiting for the scheduler. The event names the reason, such as insufficient CPU or a taint.
- A readiness event that names the failed probe<br>A probe runs against a started container, and here no container has started.

### 10. Ask the Container That Crashed (new)

Outcome: diagnose Pod failures. Lesson section: Debugging Pods from Symptom to Evidence. Claims to build on: C0356-0356, C0401-0401, C0445-0445.

`CrashLoopBackOff` tells you that a container keeps ending and being restarted. It does not tell you why, and neither does the RESTARTS number, which only counts. The evidence is with the container that ended. `kubectl logs web --previous` prints the log of the previous container, while the plain command shows the new one, which may not have written anything yet. `kubectl describe pod web` shows `Last State` with a reason and an exit code. Read both. `OOMKilled` points to memory. Exit code 1 with an error message in the log points to the application or its configuration.

**Example: Two questions, two commands**

```text
$ kubectl logs web --previous
config file missing
$ kubectl describe pod web
    Last State:  Terminated
      Reason:    Error
      Exit Code: 1
```

The log of the previous container names the cause, and the exit code confirms that the application ended itself.

**Question 1.** `kubectl get pods` shows `api 0/1 CrashLoopBackOff 7`. `kubectl logs api` prints nothing. What do you run next?

- `kubectl exec -it api -- /bin/sh`<br>Between restarts there is no running container to enter, and a new one ends again quickly.
- **Right:** `kubectl logs api --previous`<br>The new container has not written anything yet. The previous one ran until the crash, so its log is the one to read.
- `kubectl logs api --follow`<br>This follows the current container and shows a message only if it crashes while you watch.

**Question 2.** A Pod restarts every few minutes, and `kubectl describe pod` shows this. What do you do next?

```text
Last State:  Terminated
  Reason:    OOMKilled
  Exit Code: 137
```

- Correct the image tag, then watch the pull events.<br>The container ran and was ended later, so its image was pulled correctly.
- Give the liveness probe a longer timeout, then watch it.<br>A failed probe would show as an event and another reason. `OOMKilled` names memory.
- **Right:** Measure memory, then raise the limit or fix the leak.<br>`OOMKilled` means the container was killed for its memory use. Measuring shows whether the limit is too low or the use too high.

### 11. When There Is No Shell to Open (new)

Outcome: diagnose Pod failures. Lesson section: Debugging Pods from Symptom to Evidence. Claims to build on: C0423-0423, C0440-0440.

`kubectl exec` runs a program that is already in the container’s image. If the image has no shell, `kubectl exec -it web -- /bin/sh` fails although the application runs well. You do not have to rebuild the image or replace the Pod, which would remove the state you want to look at. `kubectl debug` adds a temporary container with your tools to the running Pod. With `--target=web` it can also see the processes of the container `web`, if the runtime supports it. So use `exec` when the tool is in the image, and `debug` when it is not.

**Example: The tool decides the command**

```bash
# the image has cat: run it there
kubectl exec web -- cat /etc/nginx/nginx.conf
# the image has no shell: bring one
kubectl debug -it web --image=busybox:1.38.0 --target=web
```

The first command uses a program from the image; the second adds a container that brings its own.

**Question 1.** Pod `api` runs, but behaves strangely. `kubectl exec -it api -- /bin/sh` answers that `/bin/sh` was not found. The container is also called `api`. How do you look inside while it keeps running?

- `kubectl exec -it api -c api -- /bin/bash`<br>An image without `sh` is unlikely to have `bash`. `exec` can start only what the image contains.
- `kubectl replace --force -f api-with-shell.yaml`<br>This deletes the Pod, and the behaviour you wanted to look at goes with it.
- **Right:** `kubectl debug -it api --image=busybox:1.38.0 --target=api`<br>It adds a temporary container with a shell to the running Pod and leaves the application running.

**Question 2.** You want to know which environment variables the running container `app` in Pod `web` has. Its image contains the program `env`. Which command is the simplest that answers?

- **Right:** `kubectl exec web -c app -- env`<br>The program is in the image, so `exec` can run it inside the container `app`.
- `kubectl debug -it web --image=busybox -- env`<br>This prints the variables of the new temporary container, not those of `app`.
- `kubectl logs web -c app --tail=50 | grep env`<br>The log holds what the application wrote. It lists its variables only if the application printed them.

## Part B: helpers, probes and the way to the Pod (12 units)

### 1. Containers in a Pod Share One Network (kept, question added)

Outcome: design multi-container Pods. Lesson section: Pod Fundamentals: What Kubernetes Actually Schedules.

Unit `cka-2-1-r2-shared-network` keeps its idea, example and first question as they are: A helper’s connection to `localhost:8080` is refused: what do you check first?

**Question 2.** Two web servers both listen on port 8080. You put them in one Pod, and the second one fails to start. What is the simplest correct explanation?

- **Right:** They share the Pod’s network, so the port is already taken.<br>Containers in one Pod use the same addresses. The second one needs another port or a Pod of its own.
- They share the Pod’s memory, so there is no room for two.<br>Each container has its own requests and limits. A port conflict has nothing to do with memory.
- They need a Service, which would give each of the servers its own port.<br>A Service sends traffic to Pods. It does not separate two listeners inside one Pod.

### 2. The Helper Counts Too (new)

Outcome: design multi-container Pods. Lesson section: Pod Fundamentals: What Kubernetes Actually Schedules. Claims to build on: C0105-0105, C0582-0582.

You check that a node has room for your application, and the Pod still stays Pending. The scheduler does not place containers one by one. It places the Pod, so it adds up the requests of the containers that run together. An application that asks for 200m of CPU and a sidecar that asks for 50m need a node with 250m not yet requested. An oversized helper can therefore keep a small application from starting at all. When you size a Pod, or read an `Insufficient cpu` event, look at every container in it. (Regular init containers follow another rule, because they finish first.)

**Example: Does the Pod fit?**

```text
app            requests 200m CPU
log-shipper    requests 400m CPU
Pod needs      600m CPU on one node
node-1         500m not yet requested -> does not fit
```

The application alone would fit easily; the helper’s request keeps the whole Pod off this node.

**Question 1.** A Pod runs an application and a proxy side by side. The application requests 300m of CPU and the proxy 300m. The largest amount not yet requested on any node is 500m. What happens?

- The application starts, and the proxy waits until there is room.<br>The containers of a Pod are placed together or not at all.
- **Right:** The Pod stays Pending, because it needs 600m together.<br>The scheduler adds up both requests, and no node has 600m left to give.
- The two containers start on two different nodes.<br>A Pod is always placed on one node as a whole.

**Question 2.** A Pod is Pending with the event `Insufficient cpu`. Its application requests only 100m, and a node has 400m not yet requested. What do you check next?

- The CPU limit of the application’s container<br>The scheduler compares requests. A limit applies once the container runs.
- The CPU that the node is using at the moment<br>Placement depends on what is already requested on the node, not on its present use.
- **Right:** The CPU requests of the other containers<br>All containers that run together count. A sidecar with a large request can explain the event.

### 3. Say Which Container You Mean (new)

Outcome: diagnose Pod failures. Lesson section: Debugging Pods from Symptom to Evidence. Claims to build on: C0401-0401, C0404-0420, C0426-0437.

You read a Pod’s log, find nothing wrong and look elsewhere, but you were reading the wrong container. When a Pod has several containers, `kubectl logs` and `kubectl exec` choose a default: the one named in an annotation, or else the first app container. They cannot know which one you had in mind. Add `-c` and the container’s name, for `logs`, for `exec` and for init containers too. If you do not know the names, `kubectl describe pod` lists them.

**Example: The same Pod, two logs**

```bash
kubectl logs web                  # the default container
kubectl logs web -c log-shipper   # the helper
kubectl exec web -c log-shipper -- ls /logs
```

Without `-c` you read whichever container is the default; with it you know whose output you see.

**Question 1.** Pod `web` has the containers `proxy` and `app`, in this order, and no annotation. `app` misbehaves. `kubectl logs web` shows only healthy proxy lines. What do you run?

- `kubectl logs web --previous`<br>This shows the previous proxy container. You would still not see `app`.
- **Right:** `kubectl logs web -c app`<br>Without `-c` you got the first app container, `proxy`. `-c app` selects the one you want.
- `kubectl logs app`<br>This asks for a Pod called `app`. A container is named after `-c`.

**Question 2.** Pod `shop` has the containers `app` and `cache`. You want to list `/data` as the container `cache` sees it. Which command does it?

- `kubectl exec shop -- ls /data`<br>This runs in the default container, here `app`, which has its own view of the files.
- `kubectl exec cache -- ls /data`<br>The first name is the Pod. There is no Pod called `cache`.
- **Right:** `kubectl exec shop -c cache -- ls /data`<br>`shop` names the Pod, `-c cache` the container, and the command after `--` runs inside it.

### 4. One Pod or Two? (new)

Outcome: design multi-container Pods. Lesson section: Multi-Container Pods, Init Containers, and Shared Volumes. Claims to build on: C0586-0586.

You add a helper to an application and have to choose between a second container in the same Pod and a Pod of its own. Ask what happens when the helper fails or needs more copies. If one application instance is useless without its own helper, keep them together: they start, move out and disappear as one. If the helper can fail alone, needs a different number of copies or serves several applications, give it its own workload and a Service. Containers in one Pod cannot be scaled separately, so ten copies of the application always mean ten copies of the helper.

**Example: Two helpers, two answers**

```text
Log shipper that reads this instance’s log file  -> same Pod
Image resizer that three applications call      -> own Deployment and Service
```

The shipper belongs to one instance; the resizer has its own load and its own life.

**Question 1.** Three applications need a PDF converter. It needs many copies at month end, while the applications do not. Where does it run?

- In the Pods of the three applications, as a sidecar in each.<br>Then its copies follow the applications’ copies, and each of the three carries its own converter.
- **Right:** In its own Deployment, which the apps reach by a Service.<br>It has its own load and serves several applications, so it must scale on its own.
- In the Pod of one application, which the other two then have to call.<br>It would then scale and fail with that one application, although all three depend on it.

**Question 2.** Each copy of an application needs a proxy that holds that copy’s own connection. Without the proxy the copy cannot work. Where does the proxy run?

- **Right:** In the same Pod as the application, one per copy.<br>The two share one fate, and each copy needs its own proxy. That is what a Pod is for.
- In a Deployment of its own, scaled by a number of its own.<br>Then nothing ties one proxy to one copy, and the numbers can drift apart.
- In a single Pod that serves the whole cluster.<br>One shared proxy cannot hold a separate connection for each copy, and its failure would stop them all.

### 5. Setup Steps and Helpers That Stay (kept, question added)

Outcome: design multi-container Pods. Lesson section: Multi-Container Pods, Init Containers, and Shared Volumes.

Unit `cka-2-1-r2-init-and-sidecar` keeps its idea, example and first question as they are: How do you run a one-time download and a proxy that stays?

**Question 2.** A Pod has one init container. Its process waits for the database to answer. The container has `restartPolicy: Always`, with no startup probe or `postStart` hook. Once that process is running, what can the application do?

- It waits for the database, because init containers go first.<br>Only regular init containers must finish first. `Always` turns this one into a native sidecar.
- It does not start, because the init container does not finish.<br>That would be true for a regular init container. A sidecar only has to be started.
- **Right:** It can start while the sidecar is still waiting for the database.<br>With `Always` the init container is a native sidecar. In this example the running process is enough for the kubelet to mark it started and start the application.

### 6. When the Setup Step Fails (new)

Outcome: diagnose Pod failures. Lesson section: Multi-Container Pods, Init Containers, and Shared Volumes. Claims to build on: C0448-0448, C0578-0578, C0580-0580.

Your application shows no logs and no errors, because it has not started. A regular init container must finish successfully before anything after it starts. If it fails, STATUS begins with `Init:`, for example `Init:CrashLoopBackOff`, and under the policies `Always` and `OnFailure` Kubernetes runs it again. Two things follow. First, the message is in the init container’s own log, so name it with `-c`. Second, the setup work may run more than once. It has to be safe to repeat: writing a file again does no harm, but adding a row to a database again does.

**Example: Follow the Init: status**

```bash
kubectl get pod shop
# shop   0/1   Init:CrashLoopBackOff   4   3m
kubectl logs shop -c wait-for-db
```

STATUS says that a setup step fails, and the log of that step, not of the application, gives the reason.

**Question 1.** Pod `shop` has an init container `load-config` and an app container `app`. STATUS shows `Init:Error`. Which command shows what went wrong?

- **Right:** `kubectl logs shop -c load-config`<br>`Init:` means that a setup step failed. Its output is in that container’s own log.
- `kubectl logs shop -c app --tail=50`<br>The application has not started, so it has written nothing.
- `kubectl exec shop -c app -- env`<br>There is no running application container to enter yet.

**Question 2.** An init container adds an order to an outside system and then sometimes crashes. The Pod’s policy is `Always`. What can happen?

- Kubernetes removes the order before it tries again.<br>Kubernetes knows nothing about the outside system and undoes nothing there.
- **Right:** The order is added twice, because the step runs again.<br>A failed init container is retried from the start, so its work must be safe to repeat.
- The order is added once, because setup runs one time.<br>It runs until it succeeds. After a crash that is more than one time.

### 7. A Sidecar Starts First and Stops Last (new)

Outcome: design multi-container Pods. Lesson section: Multi-Container Pods, Init Containers, and Shared Volumes. Claims to build on: C0493-0493, C0495-0495, C0497-0497.

You could list a log shipper as a second entry under `containers`, and it would mostly work. What gets lost is at the edges. App containers start in no guaranteed order, so the application may write its first lines before the shipper is there. And if the application finishes, as in a Job, a second app container keeps the Pod running. A native sidecar solves both. You write it under `initContainers` with `restartPolicy: Always`. It is started before the application, it is stopped after it, and it does not keep a finished Pod alive. If it needs time before it is useful, add a startup probe, and the application waits for that.

**Example: The two lines that make a sidecar**

```yaml
initContainers:
- name: log-shipper
  image: busybox:1.38.0
  restartPolicy: Always      # this makes it a native sidecar
containers:
- name: web
  image: nginx:1.30
```

The place under `initContainers` gives the order, and `restartPolicy: Always` lets the helper keep running.

**Question 1.** A Job’s Pod has two entries under `containers`: a worker and a log shipper that runs forever. The worker finishes its task. What happens to the Job?

- It completes, because the worker has done its task.<br>The Pod is done only when all its app containers have ended, and the shipper has not.
- It fails, because one of the containers is still running.<br>A running container is not a failure. The Pod simply goes on.
- **Right:** It does not complete, because the shipper keeps running.<br>A second app container holds the Pod open. As a native sidecar it would be stopped after the worker ended.

**Question 2.** A log shipper runs beside an application, and both are listed under `containers`. In some new Pods the application starts first. Which change makes Kubernetes start the shipper first?

- **Right:** Move the shipper to `initContainers`, with `restartPolicy: Always`.<br>The kubelet then starts the shipper before the application and keeps it running. If it needs time to get ready, a startup probe makes the application wait for that too.
- Move the shipper to the top of the `containers` list in the Pod.<br>App containers have no guaranteed start order, so the place in the list promises nothing.
- Move the shipper to `initContainers`, with no restart policy.<br>It would be a regular init container, which must finish. A shipper does not finish, so the application would not start.

### 8. Sharing Files Takes a Volume in Both (new)

Outcome: design multi-container Pods. Lesson section: Multi-Container Pods, Init Containers, and Shared Volumes. Claims to build on: C0491-0491, C0532-0532.

Containers in a Pod share a network, but each one has its own filesystem. A file written in one is not visible in the other unless both mount the same volume. In the manifest that takes three pieces: one entry under `volumes`, and in each container a `volumeMounts` entry with that volume’s name. The paths may differ; the name must match. A mistake here gives no error, just an empty directory. An `emptyDir` volume is enough for passing files along, but it is removed with the Pod, so data that must survive needs a PersistentVolume.

**Example: Follow the volume name**

```yaml
containers:
- name: web
  volumeMounts: [{name: logs, mountPath: /var/log/nginx}]
- name: reader
  volumeMounts: [{name: logs, mountPath: /logs}]
volumes:
- name: logs
  emptyDir: {}
```

Both containers name the volume `logs`, so `reader` finds in `/logs` what `web` writes to `/var/log/nginx`.

**Question 1.** `reader` should see the log files of `web`, but its directory stays empty. What is wrong in this manifest?

```text
containers:
- name: web
  volumeMounts: [{name: logs, mountPath: /var/log/nginx}]
- name: reader
  volumeMounts: [{name: data, mountPath: /logs}]
volumes:
- {name: logs, emptyDir: {}}
- {name: data, emptyDir: {}}
```

- The two containers mount their volumes at different paths.<br>The paths may differ. What has to be the same is the name of the volume.
- **Right:** The two containers mount two different volumes.<br>`web` writes to `logs` and `reader` reads from `data`. Both need the same volume name.
- The two containers cannot share an `emptyDir` volume.<br>Sharing files between the containers of one Pod is a common use of `emptyDir`.

**Question 2.** An application keeps its finished reports in an `emptyDir` volume. The Pod is deleted, and a new one takes its place. Where are the reports?

- In the new Pod, because the volume has the same name.<br>The new Pod gets a new, empty volume. The name in the manifest does not connect it to the old one.
- On the node, from where the new Pod picks them up.<br>An `emptyDir` is removed with its Pod, and the new Pod may even run on another node.
- **Right:** They are gone, because the volume went too.<br>An `emptyDir` lives as long as its Pod. Reports that must survive need a PersistentVolume.

### 9. Choose a Probe by What Failure Does (kept, question added)

Outcome: configure probes. Lesson section: Probes, Readiness, and Runtime Health.

Unit `cka-2-1-r2-probe-consequences` keeps its idea, example and first question as they are: Which probe fits an application that deadlocks?

**Question 2.** An application needs its database for every request. The database is sometimes slow for a minute. Which probe should test the database connection?

- **Right:** Readiness, so that the Pod gets no new traffic for a while.<br>A failed readiness probe only takes the Pod out of the Service. It comes back when the database answers again.
- Liveness, so that the kubelet restarts the container during that minute.<br>A restart does not make the database faster. It adds cold starts and more load.
- Startup, so that the other probes wait for the database.<br>A startup probe works until it first succeeds. It does not watch a running application.

### 10. How Long Does a Probe Wait? (new)

Outcome: configure probes. Lesson section: Probes, Readiness, and Runtime Health. Claims to build on: C0609-0609, C0612-0612, C0615-0632, C0660-0660, C0664-0664.

A slow application is restarted before it is up, and it looks like a crash. Work out how much time its probe allows. `periodSeconds` is the time between checks, and `failureThreshold` is how many must fail in a row. Multiplied, they give the budget: 10 seconds and 30 failures allow about 300 seconds. Without these fields the defaults are 10 and 3, so a liveness probe gives up after about half a minute. If only the start is slow, leave liveness strict and add a startup probe with a larger budget. Liveness and readiness wait until it has succeeded.

**Example: A slow start with its own budget**

```yaml
startupProbe:
  httpGet: {path: /, port: 80}
  periodSeconds: 10
  failureThreshold: 30     # 30 x 10 s = 300 s to start
livenessProbe:
  httpGet: {path: /, port: 80}   # defaults: 3 x 10 s
```

The application has five minutes to start, and after that a hang is noticed within about half a minute.

**Question 1.** How long may this application take to start before the kubelet stops the container?

```text
startupProbe:
  httpGet: {path: /ready, port: 8080}
  periodSeconds: 5
  failureThreshold: 24
```

- About 24 seconds, one for each allowed failure<br>The failures are not one second apart. `periodSeconds` sets the time between two checks.
- About 29 seconds, the sum of the two numbers<br>The two values are multiplied: 24 checks, 5 seconds apart.
- **Right:** About 120 seconds, the product of the numbers<br>24 failures in a row, 5 seconds apart, give the application about 120 seconds.

**Question 2.** An application needs two minutes to start and then answers quickly. It has only a liveness probe with default timing and is restarted again and again. What is the best change?

- Raise the liveness `failureThreshold` to cover two minutes.<br>It would start, but later a real hang would also go unnoticed for two minutes.
- **Right:** Add a startup probe with a budget of two minutes.<br>The startup probe holds liveness back during the slow start. Afterwards liveness reacts as fast as before.
- Add a readiness probe whose budget covers two minutes.<br>Readiness decides about traffic. It does not hold the liveness probe back.

### 11. What Did the Probe Really Test? (new)

Outcome: configure probes. Lesson section: Probes, Readiness, and Runtime Health. Claims to build on: C0602-0602, C0670-0670.

A probe can pass while your application is broken, or fail while it works. To understand either result, ask what was tested and from where. A TCP probe proves that something accepts connections on the port, and a deadlocked server can still do that. An HTTP probe needs the application to answer a request. The kubelet sends these checks to the Pod’s IP address, not to `localhost`. So an application that listens only on `localhost` answers you inside the container and still fails its probe.

**Example: The same port, two results**

```text
App listens on 127.0.0.1:8080
kubectl exec web -- wget -qO- http://localhost:8080/   -> ok
kubelet probe to 10.244.1.5:8080                       -> connection refused
```

Both results are correct: the test from inside uses `localhost`, and the probe uses the Pod’s address.

**Question 1.** An application deadlocks. Its port still accepts connections, but no request gets an answer. Which liveness probe notices it?

- **Right:** `httpGet` on a light path that the application itself answers<br>The probe needs a real answer from the application, and a deadlocked one cannot give it.
- `tcpSocket` on the port on which the application is listening<br>The port still accepts connections, so this probe passes.
- `tcpSocket` on the same port, but checked at a much shorter interval<br>More frequent checks of the open port pass just as often.

**Question 2.** A readiness probe on port 8080 reports `connection refused`. Inside the container, `wget http://localhost:8080/` works. What is the likely cause?

- The probe’s timeout is too short for the application.<br>A slow answer gives a timeout. `connection refused` means that nothing listens at that address.
- The Service in front of the Pod selects the wrong label.<br>The kubelet probes the Pod directly. A Service plays no part in it.
- **Right:** The application listens only on `localhost` in the Pod.<br>The kubelet connects to the Pod’s IP address. The application has to listen there too.

### 12. Test One Hop at a Time (new)

Outcome: design multi-container Pods. Lesson section: Pod Networking and Direct Inspection. Claims to build on: C0704-0704.

A request through a Service fails, and there are several places where it can break. Each test you run covers its own part of the way. A request to `localhost` from inside the Pod tests the application and its port. A request from another Pod to the Pod’s IP adds the Pod network. A request to the Service name adds DNS, the Service’s selector and its ready endpoints. Go from the nearest to the farthest. The first test that fails shows where to look, and one that passes says nothing about the parts it did not cross.

**Example: Three tests, three distances**

```text
inside the Pod   -> localhost:80         ok
another Pod      -> 10.244.1.5:80        ok
another Pod      -> http://web/          fails
Look at: DNS name, selector, readiness, endpoints
```

The application and the Pod network work, so the fault is in what the Service adds.

**Question 1.** Requests to the Service `web` fail. From another Pod, a request straight to the Pod’s IP address works. Where do you look next?

- At the application’s port and process<br>The direct request got an answer, so the application listens and works.
- **Right:** At the Service’s selector and endpoints<br>The direct request skipped the Service. What it adds is the name, the selector and the ready endpoints.
- At the network between the two nodes<br>The direct request crossed the Pod network and arrived.

**Question 2.** Requests to a Service fail. Inside the Pod, a request to `localhost` on the application’s port fails too. Where do you look first?

- **Right:** At the application: its process and its port<br>The nearest test already fails. Nothing farther away can work before the application answers.
- At the Service: its selector and its ports<br>The request to `localhost` never reached the Service, and it failed as well.
- At the cluster’s DNS: the name of the Service<br>`localhost` needs no cluster DNS, so this failure has another cause.
