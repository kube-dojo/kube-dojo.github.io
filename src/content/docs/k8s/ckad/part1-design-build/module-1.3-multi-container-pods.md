---
title: "Module 1.3: Multi-Container Pods"
slug: k8s/ckad/part1-design-build/module-1.3-multi-container-pods
sidebar:
  order: 3
revision_pending: false
lab:
  id: ckad-1.3-multi-container-pods
  url: https://killercoda.com/kubedojo/scenario/ckad-1.3-multi-container-pods
  duration: "55 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Essential CKAD skill requiring pattern recognition
>
> **Time to Complete**: 50-60 minutes
>
> **Prerequisites**: Module 1.1 (Container Images), Module 1.2 (Jobs and CronJobs)

---

## Learning Outcomes

After completing this module, you will be able to:

- **Design** multi-container Pod architectures that apply init, sidecar, ambassador, and adapter patterns without mixing unrelated responsibilities into one image.
- **Diagnose** multi-container Pod lifecycle failures, including init container retry loops, sidecar readiness problems, and shared-volume communication gaps.
- **Implement** a sidecar logging pattern that uses a shared volume to ship output from a main application container while preserving application image simplicity.
- **Evaluate** when containers in one Pod should communicate through localhost networking, shared volumes, or process namespace sharing.

---

## Why This Module Matters

Hypothetical scenario: your team owns a small web service that starts cleanly in development, then stalls in the cluster because it needs a generated configuration file, a reachable database endpoint, and a log shipper before it can safely receive traffic. The first instinct is often to add shell tools, retry loops, and log forwarding into the application image. That feels convenient for the first release, but it also means every operational concern now ships at the same pace as the app, shares the same failure domain inside the process, and requires the application team to own code that is not really application logic.

Kubernetes gives you a more precise boundary: the Pod. A Pod is not just a wrapper around one container; it is the smallest schedulable unit that can hold multiple cooperating containers with shared storage and network resources. Multi-container Pods let you say, "this process is the application, this process prepares the filesystem, this process tails logs, and this process translates a local request into an external connection." The containers stay separately packaged, but Kubernetes schedules them together and the kubelet tracks and can restart each container separately.

For CKAD work, this topic matters because many exam tasks are not about inventing a new workload type. They are about recognizing which responsibility belongs in `initContainers`, which belongs beside the app for the lifetime of the Pod, and which communication path should join the containers together. In production, the same skill protects deployment speed and operational clarity. A clean multi-container design can make failure easier to isolate, logs easier to collect, and startup dependencies easier to reason about without turning the main image into a toolbox.

---

## The Pod Boundary You Are Designing

The most important idea in this module is that a multi-container Pod is a deliberate coupling choice. Containers inside one Pod are scheduled to the same node, share the same Pod IP address, and can share volumes declared in the Pod spec. That makes the Pod an excellent place for tightly coupled helper processes, but a poor place for independent services that should scale, roll out, or fail separately. If two processes do not need the same fate, same node, or same local resources, they usually belong in separate Pods behind a Service instead.

Think of a Pod like a small food truck rather than a whole restaurant. The main container is the cook preparing the menu, but the truck may also need someone to stock the counter before opening, someone to watch the order printer, someone to translate card payments, and someone to keep the work area observable. They share the same truck, utilities, and service window, so they must coordinate carefully. They are still different jobs, and that separation is what keeps the cook from becoming responsible for every operational chore.

That analogy has a practical limit. Kubernetes does not give each helper an independent Service identity, independent scheduling decision, or independent rollout timeline when it lives in the same Pod. The whole Pod becomes Ready only when every app container and native sidecar is ready and all readiness gates are true, and a restart of the Pod restarts the whole local arrangement. Use that constraint as a design signal: multi-container Pods are for local collaboration, not for building a miniature distributed system inside a single YAML object.

> **Pause and predict**: If a Pod must wait for a database name to resolve, serve web traffic, and continuously ship access logs to another system, which responsibilities should run before startup and which should run for the lifetime of the app? Write down the container names you would choose before reading on.

<details>
<summary>Compare your design</summary>

The four patterns in this module describe common reasons to share a Pod boundary. Init containers handle blocking setup that must finish before the app starts. Sidecars run alongside the app to provide continuous support such as logging or synchronization. Ambassadors proxy local application traffic to something outside the Pod, usually hiding connection details. Adapters translate one local format into another format that outside systems expect. These names are not Kubernetes object kinds; they are design patterns expressed with normal Pod fields.

Use a regular init container for the lookup, an app container for the web server and a sidecar for the log shipper.

</details>

---

## The Four Patterns You Must Know

The patterns are easiest to learn when you separate time from communication. Init containers are defined by time: they run before app containers and must complete successfully. Sidecar, ambassador, and adapter containers are defined by ongoing communication with the main container or the outside world. They may share files, speak over localhost, or expose a translated interface, but they are expected to keep running while the application is useful.

```mermaid
flowchart TD
    subgraph MultiContainerPatterns [Multi-Container Patterns]
        direction TB
        
        subgraph Init [Init Container Pattern]
            direction LR
            I1[Init Container] -->|Completes & Exits| M1[Main Container]
        end
        
        subgraph Sidecar [Sidecar Pattern]
            direction LR
            M2[Main Container] <-->|Enhances/Logs| S1[Sidecar Container]
        end
        
        subgraph Ambassador [Ambassador Pattern]
            direction LR
            M3[Main Container] -->|Local request| A1[Ambassador Proxy] -->|External connection| EXT[External Service]
        end

        subgraph Adapter [Adapter Pattern]
            direction LR
            M4[Main Container] -->|Raw/Legacy Data| AD1[Adapter Container] -->|Standard Format| MON[External Monitor]
        end
    end
```

The diagram shows why "multi-container" is not a single technique. An init container is not a weaker sidecar; it is a different lifecycle contract. An ambassador is not just "another helper"; it has a network-facing job that changes how the application reaches dependencies. An adapter may never be called by the app at all, because its job can be to read local output and present it in a standard shape to a monitoring system.

This distinction keeps your YAML honest. If a container must finish and exit, do not make it a regular container with `sleep` just to keep the Pod alive. If a container must provide a local proxy while requests are in flight, do not hide that dependency inside an init script that stops before traffic arrives. If a container only transforms files or metrics, do not force the main application to learn that external format when a local adapter can own the translation.

The CKAD version of this skill is often a quick design decision under time pressure. You may be given a pod that needs a generated file, a second container that tails logs, and a command that has to target one specific container. The correct answer is usually not a new controller or a custom resource. It is a Pod spec that uses the right field, a shared volume or localhost path, and explicit `kubectl` flags that remove ambiguity.

---

## Init Containers: Blocking Work That Must Finish

The kubelet runs regular init containers sequentially. It starts the first, waits for it to exit successfully, starts the next one, and only starts the app containers after all regular init containers have completed. That gives you a clean place for setup work that should not remain running, such as waiting for DNS, preparing a directory, rendering a configuration file, or changing permissions on a mounted volume.

The key design benefit is image separation. Your application image can stay small and focused while an init container uses a different image that contains tools such as `nslookup`, `git`, or a database client. That does not make the setup unimportant; it makes the setup explicit. Anyone reading the Pod spec can see which steps must complete before the app exists, and anyone diagnosing the Pod can inspect init container status separately from application container readiness.

Failure behavior is strict by design. If a regular init container exits non-zero and its effective restart policy allows retries, the kubelet retries that init container until it succeeds. The main containers do not start, because Kubernetes treats incomplete initialization as a reason the Pod is not ready to run the workload. This is exactly what you want for required setup, but it is a bad fit for optional background work or long-running watchers.

> **DNS check**: A plain `grep -q 'Address:'` can match the DNS server's address. In the IPv4 kind lab, look for the answer's `Name:` line and compare the returned address with the Service's ClusterIP. DNS resolution alone says nothing about backend readiness.

**Pattern only.** To try the examples before the exercise, run its Setup first. Use only that shell and its private directory. Finish with Cleanup, then start fresh for the drills. Use `create` so a name collision stops you.

Create the Service in the Pod's namespace. Save the manifest as `$pods_dir/init-demo.yaml` and run `kubectl --kubeconfig "${pods_dir:?Run Setup first}/config" create -f "$pods_dir/init-demo.yaml"`. The example assumes the default `cluster.local` domain and a mounted service account token.

```bash
kubectl --kubeconfig "${pods_dir:?Run Setup first}/config" create svc clusterip myservice --tcp=80:80
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: init-demo
spec:
  initContainers:
  - name: init-wait
    image: busybox:1.36
    command: ['sh', '-c', 'name=myservice.$(cat /var/run/secrets/kubernetes.io/serviceaccount/namespace).svc.cluster.local; until nslookup "$name" 2>&1 | grep -q "^Name:"; do echo waiting; sleep 2; done; nslookup "$name"']
  - name: init-setup
    image: busybox
    command: ['sh', '-c', 'echo "Setup complete" > /data/ready']
    volumeMounts:
    - name: shared
      mountPath: /data
  containers:
  - name: main
    image: nginx
    volumeMounts:
    - name: shared
      mountPath: /usr/share/nginx/html
  volumes:
  - name: shared
    emptyDir: {}
```

In this example, `init-wait` blocks startup until `myservice` resolves, and `init-setup` writes a file into an `emptyDir` volume that the nginx container later mounts. The two init containers do not need the nginx image, and nginx does not need DNS troubleshooting tools or setup scripts. The shared volume is the handoff point, while the sequential init lifecycle is the ordering guarantee.

Regular init containers also have different API rules from app containers. They are expected to finish, so Kubernetes does not allow the usual health probe fields on regular init containers. Native sidecar containers are the exception, but they are defined with a different contract that you will see in the sidecar section. For ordinary init work, the success signal is simple: the command exits with status zero, then Kubernetes moves to the next step.

| Property | Behavior |
|----------|----------|
| Run order | Sequential (init1, then init2, then main) |
| Failure | The kubelet retries the failed init container. With effective policy `Never`, the Pod fails. |
| Restart policy | An app restart alone does not rerun init. If the Pod sandbox is recreated, init runs again. |
| Resources | Can have different resource limits than app containers |
| Probes | No probes on *regular* init containers (native sidecars with `restartPolicy: Always` support probes) |

The table is worth reading as an operational checklist. "Sequential" means a later init container never races an earlier one. "Failure" means a bad setup command can hold the entire Pod in an init state. "Resources" means an init container can request enough CPU or memory for a heavy startup task. The node keeps the effective Pod request reserved after initialization.

**Pattern only.** Once `init-wait` has started, inspect its state and logs.

```bash
# Check init container status
kubectl get pod init-demo

# Detailed status
kubectl get pod init-demo -o jsonpath='{.status.initContainerStatuses[*].state}{"\n"}'

# Init container logs
kubectl logs init-demo -c init-wait
```

When a Pod is stuck in `Init:0/1` or `Init:1/2`, start with `kubectl describe pod` and the logs for the active init container. The describe output shows image pull failures, command failures, restart counts, and event messages. The logs show what the setup command printed before it exited or retried. Do not debug the main container first, because the main container may not exist yet.

What happens if a regular init container runs `sleep 3600`?

<details>
<summary>Check your prediction</summary>

Startup waits an hour, then continues if the command exits zero. Check the init command and Events first.

</details>

---

## Sidecar Containers: Continuous Help Beside the App

The sidecar pattern describes a helper container that runs alongside the main container for the useful life of the Pod. A sidecar extends the workload without changing the application image, which is why the pattern is common for log shipping, local synchronization, telemetry collection, and security helpers. The app writes files, exposes local endpoints, or emits signals in its normal way, while the sidecar handles a cross-cutting concern that would otherwise bloat the app image.

Historically, many Kubernetes sidecars were simply additional entries under `spec.containers`. That classic form is still common in examples and works well when both containers can start and stop without special ordering requirements. Kubernetes also supports native sidecar containers in Kubernetes {{exam-version ckad}} through init containers with `restartPolicy: Always`. Native sidecars start before ordinary app containers, remain running, support probes, and are terminated after the app containers, which solves important startup and shutdown ordering problems. Native sidecars stop in reverse declaration order after the apps stop. They do not prevent a Job from completing.

The distinction matters because a sidecar is not just "a second container." Without a `startupProbe`, the kubelet can advance as soon as the native sidecar process runs. Use a `startupProbe` when the next container must wait for the helper to work. If the helper only tails a file and can tolerate ordinary app-container lifecycle behavior, the classic pattern is often enough for a CKAD exercise. In both cases, the helper must run a foreground process. A command that exits immediately turns a sidecar into a restart problem.

**Pattern only.** Save as `$pods_dir/sidecar-demo.yaml`, run `kubectl --kubeconfig "${pods_dir:?Run Setup first}/config" create -f "$pods_dir/sidecar-demo.yaml"` and wait with `kubectl wait --for=condition=Ready pod/sidecar-demo --timeout=180s`.
```yaml
apiVersion: v1
kind: Pod
metadata:
  name: sidecar-demo
spec:
  containers:
  - name: main
    image: nginx
    readinessProbe: {httpGet: {path: /, port: 80}}
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx
  - name: log-shipper
    image: busybox
    command: ['sh', '-c', 'tail -F /var/log/nginx/access.log']
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx
  volumes:
  - name: logs
    emptyDir: {}
```

This classic sidecar example uses a shared `emptyDir` volume as the contract between nginx and the log shipper. Nginx writes access logs under `/var/log/nginx`, and the busybox helper tails the same path. The main image does not need a log forwarding binary, credentials, or a second process supervisor. The sidecar owns the log stream, and the application owns serving HTTP content.

The HTTP probe checks that nginx serves the page. Generate traffic with `kubectl exec sidecar-demo -c log-shipper -- wget -qO- http://127.0.0.1/`. The request can finish before `tail -F` prints the line. Run `kubectl logs -f sidecar-demo -c log-shipper` and press Ctrl+C after you see the request from `127.0.0.1`.

**Pattern only.** Compare this native sidecar with the previous manifest. Which field changes the startup order?

<details>
<summary>Native sidecar manifest</summary>

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: native-sidecar-demo
spec:
  initContainers:
  - name: log-shipper
    image: busybox
    restartPolicy: Always
    command: ['sh', '-c', 'tail -F /var/log/nginx/access.log']
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx
  containers:
  - name: main
    image: nginx
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx
  volumes:
  - name: logs
    emptyDir: {}
```

</details>

That separation has a cost. The Pod readiness view includes multiple containers, so a broken sidecar can keep the whole Pod from becoming Ready even if the main process is healthy. That is often desirable when the sidecar is required for safe service, such as a proxy or security agent, but it can surprise teams that treat log shipping as optional. A crashed helper is unready even without a readiness probe. If its failure must leave Service traffic unaffected, put it in a separate Pod.

Sidecars also compete for node resources inside the same Pod. If the log shipper has no CPU or memory limit, it can interfere with the main container during bursts. If it has limits that are too tight, it may crash or lag behind the file it reads. The clean architecture is not complete until the helper has realistic resource requests, a foreground command, and a failure mode that matches how important the helper is to the workload.

---

## Inter-Container Communication: Files, Localhost, and Processes

> **Stop and think**: Which path would you use for append-only logs? Which would you use for a request that needs a response before the app can continue?

<details>
<summary>Check your choices</summary>

Use a shared volume for the log file and localhost for the request. The reader can catch up on a file later, but the caller needs an immediate response.

</details>

**Patterns only.** The following fragments illustrate Pod fields and communication paths.
Containers in the same Pod share the same network namespace, including the same Pod IP address and the same localhost interface. Use `localhost:8080` if the server listens on loopback or a wildcard address covering loopback. A listener bound only to the Pod IP needs that IP. This is useful for proxying, metrics endpoints, local API calls, and other request-response flows where a network protocol is already the natural interface.

Shared volumes solve a different problem. They provide a filesystem handoff between containers, which works well for generated configuration, static assets, logs, cache files, and other data that does not require an immediate network response. A volume also lets containers mount the same storage at different paths, so the producer can write to a convenient location while the consumer reads from the path its image expects. That flexibility is one reason `emptyDir` is so common in CKAD multi-container tasks.

The decision is not about which mechanism is more Kubernetes-native. It is about the contract between processes. Files are good when data can be written, observed, retried, or tailed over time. Localhost is good when the app needs a live service with request ordering, connection handling, or protocol behavior. Process namespace sharing is narrower and should be used only when one container needs to inspect or signal processes in another container for debugging or specialized supervision.

```yaml
volumes:
- name: shared
  emptyDir: {}
```

The `emptyDir` volume is created when the Pod is assigned to a node and exists as long as that Pod instance exists on the node. It is a clean fit for data that can be recreated, such as generated HTML, copied assets, or a log stream. It is not a replacement for durable storage. If the Pod is deleted and recreated, the new Pod receives a new empty directory.

```yaml
# Main container listens on 127.0.0.1:8080
# Sidecar can access localhost:8080
```

Localhost communication has a different failure mode from file sharing. If the target process is not listening yet, the client receives connection errors. Two listeners on the same address, protocol and port normally conflict. TCP and UDP can share a port number. This is why an ambassador proxy and the main app need an explicit port plan. The containers share the network namespace, so port conflicts are real even though the containers have separate filesystems.

```yaml
spec:
  shareProcessNamespace: true
```

Setting `shareProcessNamespace: true` allows containers in the Pod to view processes from other containers. That can be valuable when a debug or helper container needs to inspect process IDs, send signals, or use tools that depend on a shared process table. The Kubernetes nginx signal example needs `SYS_PTRACE`. Sharing also weakens isolation, because process visibility crosses container boundaries inside the Pod. Treat it as a targeted diagnostic or supervision tool rather than a default setting for ordinary sidecar designs.

> **Before running** a shared-volume Pod, predict the first observable proof that the volume is working.

<details>
<summary>Check your prediction</summary>

Look for the reader printing a line written by the writer or nginx serving a file created by an init container. Pod phase alone cannot show that the mounts agree.

</details>

---

## Ambassador, Adapter, and Ephemeral Debugging

The ambassador pattern uses a helper container as a local representative for something outside the Pod. The main application connects to `localhost` or another local address, and the ambassador handles the real external endpoint, TLS behavior, connection pooling, routing, or retry policy. This keeps external networking logic out of the application image, but it also makes the ambassador part of the request path. If the ambassador is down, slow, or misconfigured, the app may be healthy yet unable to reach its dependency.

Ambassadors are useful when the application should not know the real destination. A database proxy can let the app connect to `localhost:5432` while the proxy owns the actual database host, pool settings, and outbound TLS. The important recognition point is that the main container talks locally while the helper handles the outside network.

**Pattern only.** `myapp` and `ambassador-proxy` stand for your own images.
```yaml
apiVersion: v1
kind: Pod
metadata:
  name: ambassador-demo
spec:
  containers:
  - name: main
    image: myapp
    env:
    - name: DB_HOST
      value: "localhost"    # Ambassador handles actual connection
    - name: DB_PORT
      value: "5432"
  - name: db-proxy
    image: ambassador-proxy
    env:
    - name: REAL_DB_HOST
      value: "db.production.svc"
    - name: REAL_DB_PORT
      value: "5432"
    ports:
    - containerPort: 5432   # Documents the port. The proxy must listen on it.
```

The adapter pattern points in a different direction. Instead of hiding an external dependency from the app, an adapter translates the app's local output for another system. A legacy process might write custom metrics, plain text logs, or a vendor-specific status file. The adapter reads that local format and exposes a standard interface, such as Prometheus metrics or structured JSON, without forcing a source-code change in the main application.

Adapters are especially useful when the main image is owned by another team, frozen for compliance reasons, or simply not worth changing for a monitoring integration. The adapter lets the Pod speak two languages locally: the application's native language on one side and the platform's expected language on the other. The tradeoff is that the translation logic now has to be deployed, monitored, and versioned as part of the Pod contract.

Ephemeral containers are not one of the four architecture patterns, but they matter when debugging multi-container Pods. They are added to an existing Pod through the `ephemeralcontainers` subresource and are intended for interactive troubleshooting, especially when production images do not include tools such as a shell or network client. In Kubernetes {{exam-version ckad}}, ephemeral containers remain a debugging feature rather than a normal way to run application helpers.

The restrictions are intentional. Ephemeral containers do not support fields such as `ports`, ordinary probes, or resource declarations in the same way app containers do, and once an ephemeral container is added, it cannot be changed or removed from that Pod. If you make a typo in an ephemeral debug command, you add another ephemeral container with a new name. That permanence makes them useful for investigation, not for planned application behavior.

The practical boundary is simple: if the container is part of the workload design, put it in the Pod spec as an init container, regular app container, or native sidecar. If the container is a temporary tool for inspecting a live Pod, use an ephemeral container. Mixing those purposes creates confusing YAML, unclear ownership, and unreliable exam answers.

---

## Lifecycle and Exam-Speed Construction

A Pod with multiple containers still has the standard Pod phases: `Pending`, `Running`, `Succeeded`, `Failed`, and `Unknown`. Those phases describe the whole Pod, not each individual container. To diagnose a multi-container Pod, you need container-level status as well as Pod-level phase. A Pod can be `Running` while one container is not Ready, and it can be stuck in an init status before any application container has started.

The Pod sets the default restart policy (`Always`, `OnFailure` or `Never`). In Kubernetes {{exam-version ckad}}, app containers and regular init containers can override it individually with `restartPolicy` and `restartPolicyRules` (beta, enabled by default). A container can restart inside the same Pod. A native sidecar always uses `Always`.

For each resource, use the Pod-level request in `spec.resources.requests` if set. Otherwise, for each init entry, add its request to those of native sidecars listed before it. Compare the highest such sum with the sum for all apps and native sidecars and take the larger value. Add Pod overhead last. With no Pod-level CPU request or overhead, a 100m native sidecar before a 200m init and a 50m app reserves 300m CPU even after startup.

`kubectl run --overrides` can supply a multi-container spec, but YAML is easier to edit. During the CKAD exam, the fast path is usually generate, edit, apply, and verify. Generate a starter Pod manifest with `--dry-run=client -o yaml`, edit the containers and volumes, then apply the file. This gives you valid scaffolding while leaving room to add the extra containers that imperative `kubectl run` does not express well.

**Pattern only.** Generate a starter in the private lab directory. Build `multi` with nginx, a BusyBox helper and an init step. Try first, then compare.

```bash
(set -C; kubectl run multi --image=nginx --dry-run=client -o yaml > "${pods_dir:?Run Setup first}/multi.yaml")
```

<details>
<summary>Compare the two versions</summary>

Keep your version. Save one of these alternatives as `$pods_dir/multi-solution.yaml`, compare with `diff -u "$pods_dir/multi.yaml" "$pods_dir/multi-solution.yaml"`, then run `kubectl --kubeconfig "${pods_dir:?Run Setup first}/config" create -f "$pods_dir/multi-solution.yaml"`. Adding containers to an existing Pod requires replacement.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: multi
spec:
  containers:
  - name: nginx
    image: nginx
  - name: sidecar           # ADD THIS
    image: busybox          # ADD THIS
    command: ["sh", "-c", "echo helper started && sleep 3600"]
```

This generated-and-edited manifest is intentionally plain. It proves the shape of a multi-container Pod before you add more complex behavior. A `sleep` command can be useful for a quick exam scaffold when you need a container to remain running, but it is not a production sidecar design. In real workloads, the sidecar should run the actual foreground helper process, such as a proxy, collector, file watcher, or log shipper.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: multi
spec:
  initContainers:           # ADD THIS SECTION
  - name: init
    image: busybox
    command: ["sh", "-c", "echo init done"]
  containers:
  - name: nginx
    image: nginx
  - name: sidecar
    image: busybox
    command: ["sh", "-c", "echo helper started && sleep 3600"]
```

</details>

Read by field. The kubelet processes `initContainers` in list order before starting `containers`, regardless of YAML field order. A long-running init entry needs `restartPolicy: Always` to act as a native sidecar. A setup command placed beside the app can race startup.

---

## Debugging Multi-Container Pods

For a multi-container Pod, `kubectl logs` and `kubectl exec` without `-c` use a valid `kubectl.kubernetes.io/default-container` annotation if set. With no name set, both select the first entry in `spec.containers` and print `Defaulted container … out of: …` on stderr. If the name is missing from the Pod, `logs` warns and falls back to the first app container, while `exec` fails. Name the container to avoid reading the wrong evidence.

**Pattern only.** Wait for `multi` with `kubectl wait --for=condition=Ready pod/multi --timeout=180s`. After a container restart, `kubectl logs multi -c sidecar --previous` reads the previous instance's logs if available. For an interactive shell, use `kubectl exec -it multi -c sidecar -- sh` and press Ctrl+D to leave it.

```bash
# Logs from specific container
kubectl logs multi -c sidecar

# Exec into specific container
kubectl exec multi -c sidecar -- sh -c 'echo "$HOSTNAME"'

# Describe shows all containers
kubectl describe pod multi
```

`kubectl describe pod` remains the broadest first look because it shows init containers, app containers, restart counts, state transitions, readiness, mounts, and Events in one place. Use it to identify which container is failing, then narrow the investigation with logs or exec. If the Pod is stuck before app startup, use the init container logs. If the Pod is `1/2 Ready`, check the non-ready app or sidecar container.

```bash
# App container names
kubectl get pod multi -o jsonpath='{.status.containerStatuses[*].name}'

# Check if ready
kubectl get pod multi -o jsonpath='{range .status.containerStatuses[*]}{.name}{"\t"}{.ready}{"\n"}{end}'
```

JSONPath is a useful CKAD tool because it gives quick answers without scrolling through a long describe output. The first command prints the app container names from status, while the second prints each app container and its readiness value. If you need init container status, including native sidecars, inspect `.status.initContainerStatuses` instead. The habit is the same: ask Kubernetes for the specific container boundary you are debugging.

| Symptom | Cause | Solution |
|---------|-------|----------|
| Pod stuck in `Init:0/1` | Init container not completing | Check init container logs |
| One container `CrashLoopBackOff` | Repeated exits, bad configuration, memory limits or failing startup or liveness probes | Check previous logs, termination reason and Events |
| Containers can't share data | No shared volume | Add `emptyDir` volume |
| Main can't reach sidecar | Network misconfiguration | Use `localhost:port` |

The table captures the first branch of the debugging tree. Init states point toward init logs, crash loops point toward command or image behavior, missing shared data points toward volumes and mounts, and connection failures point toward localhost ports or process readiness. The mistake is treating every multi-container failure like a generic Pod failure. You need to ask which boundary is broken: lifecycle, filesystem, network, or command targeting.

Before you reach for an ephemeral container, decide what evidence you cannot get from normal status, logs, and describe output. Ephemeral containers are valuable when the target image lacks tools, but they should not replace basic diagnosis. If the issue is a bad mount path, `kubectl describe pod` will often show it. If the issue is a sidecar command that exits immediately, the sidecar logs are usually enough.

---

## Patterns & Anti-Patterns

**Pattern: keep setup separate from serving.** Use regular init containers for work that is safe to repeat and must finish before the application starts. This works when the setup output is a file, directory, permission change, schema check, or dependency probe that has a clear success condition. It scales operationally because the app image stays small while startup logic remains visible in the Pod spec.

**Pattern: share files only when files are the contract.** A sidecar that tails a log file or an init container that writes generated content is easy to reason about because the shared volume is the handoff. This works best for append-only or replaceable data that can be recreated when the Pod is recreated. It becomes fragile when the file format is undocumented or when two containers write to the same path without ownership rules.

**Pattern: use localhost for live request paths.** An ambassador proxy, local metrics endpoint, or in-Pod API call should usually use the shared network namespace rather than a shared file. The request-response shape gives the caller immediate success or failure, and the proxy can own protocol behavior that the application should not implement. The scaling limit is that the proxy is now part of every request, so it needs resources, readiness, and logs.

**Anti-pattern: turning init containers into background services.** A regular init container that runs forever blocks the app containers forever. Teams fall into this when they copy a long-running shell loop into the wrong field because it looks like the easiest place to add helper work. The fix is to move continuous behavior to a sidecar, or to use native sidecar semantics when startup and shutdown ordering are part of the requirement.

**Anti-pattern: using one Pod as a small cluster.** If two containers should scale independently, roll out independently, or survive each other's failures independently, placing them in one Pod hides real architecture behind a local convenience. Teams often do this to avoid Services or Deployments early in a project. The better design is separate Pods with a Service boundary, leaving multi-container Pods for helpers that truly share a lifecycle.

**Anti-pattern: omitting the container name during diagnosis.** In a multi-container Pod, commands without `-c` can send you toward the wrong evidence. This happens because the single-container habit is strong and because `kubectl describe pod` shows a lot of information at once. The fix is to list container names early, then use explicit container targeting for logs, exec, and mental ownership of each process.

**Anti-pattern: treating observability helpers as free.** A log shipper, adapter, or metrics sidecar consumes CPU, memory, network, and failure budget inside the Pod. Teams fall into this because helpers look smaller than the main app and are often copied from examples. The fix is to define resource requests, confirm the helper runs a foreground process, and account for a failed helper taking the Pod out of normal Service traffic.

---

## Decision Framework

Choose the pattern by asking three questions in order. First, does the work need to finish before the application starts? If yes, it is init work unless it must remain running as a native sidecar. Second, does the work need to run continuously beside the app? If yes, decide whether it enhances the app, proxies external traffic, or translates output. Third, what is the communication contract: a file, a local network call, or process visibility?

This order prevents a common design shortcut. Many helper requirements sound similar at first because they all involve "another container." The lifecycle question separates setup from runtime. The responsibility question separates sidecar, ambassador, and adapter. The communication question decides whether you need a volume, a port plan, or `shareProcessNamespace`. You can apply this framework quickly during the exam and more deliberately during production review.

Choose a pattern and give your reason for each task before opening the table. Include a migration that must run once per release.

<details>
<summary>Compare your choices</summary>

| Scenario | Pattern | Why |
|----------|---------|-----|
| Wait for database before starting | Init | One-time dependency check |
| Ship logs to Elasticsearch | Sidecar | Continuous operation |
| Download config before app starts | Init | Setup task |
| Watch config file for changes | Sidecar | Continuous operation |
| Proxy database connections | Ambassador | Abstraction layer |
| Run database migrations | Job for one release task | Use init only for work safe to repeat in each Pod |
| Add TLS to non-TLS app | Ambassador | Protocol handling |
| Collect Prometheus metrics | Sidecar | Continuous operation |
| Translate legacy logs to JSON | Adapter | Data format translation |
| Expose JMX as Prometheus metrics | Adapter | API protocol translation |

Use the table as a pattern-recognition drill, but do not stop at the middle column. The "Why" column is what keeps the answer transferable. A dependency check can run before each Pod starts. A release-wide migration needs its own Job and safe retries. Log shipping and config watching are sidecar work because they continue while the app runs. TLS proxying is ambassador work because the app talks locally while the helper handles protocol concerns outside the Pod.

</details>

There are edge cases. A database migration might be better as a Job when it must run once per release rather than once per Pod replica. A config watcher might be unnecessary when a ConfigMap reload mechanism or rollout is enough. A service mesh might replace a hand-written ambassador container in a production platform. Those alternatives do not weaken the multi-container patterns; they remind you to choose the smallest Kubernetes primitive that matches lifecycle, ownership, and failure behavior.

For CKAD purposes, keep one practical sequence in mind. Generate a starter manifest, edit the correct container section, add volumes only when there is a file handoff, and verify with container-specific commands. If a task asks for a Pod, answer with a Pod. If it asks for a one-time cluster operation, consider whether a Job is more appropriate, but do not overbuild the solution when the requirement is clearly local to one Pod.

---

## Did You Know?

- **Init containers can use different images from app containers.** This lets you run setup tools such as DNS utilities, Git clients, or database clients without permanently adding those tools to the application image.
- **SidecarContainers became stable in Kubernetes v1.33.** In Kubernetes {{exam-version ckad}}, native sidecars use `initContainers` with `restartPolicy: Always`. <!-- exam-version-literal: historical 1.33 -->
- **Ephemeral containers became stable in Kubernetes v1.25.** They are designed for debugging running Pods and are added through a special API subresource rather than ordinary Pod spec editing. <!-- exam-version-literal: historical 1.25 -->
- **A Pod has exactly five documented phase names.** They are `Pending`, `Running`, `Succeeded`, `Failed`, and `Unknown`, while detailed container state lives under container status fields.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting `-c container` | Single-container habits carry over, so logs or exec commands can target the wrong container | Always specify `-c container-name` when inspecting multi-container Pods |
| Init container with `sleep` | A long-running helper is accidentally placed in the blocking init lifecycle | Ensure init commands exit zero, and move continuous work to a sidecar |
| No shared volume | The producer writes a file into its own filesystem, while the consumer reads a different filesystem | Add an `emptyDir` volume and mount it into both containers at the required paths |
| Sidecar exits immediately | The helper command performs one action and exits instead of running a foreground service | Run a real foreground helper process, or use a deliberate long-running command only for exam scaffolding |
| Wrong port in localhost | Containers share one network namespace, so port assumptions and conflicts are easy to miss | Check the listening address, protocol and port before using `localhost:port` |
| Modifying an ephemeral container | Ephemeral containers feel like normal spec entries, but the API treats them as append-only debug entries | Add a new ephemeral container with a new name if the first debug attempt was wrong |
| Missing `shareProcessNamespace` | A debug or helper container expects to see another container's process IDs by default | Set `shareProcessNamespace: true` only when cross-container process visibility is required |
| Using livenessProbe on a regular init container | Probe fields are copied from app containers into a lifecycle that only needs an exit status | Remove app-style probes from regular init containers and make the command return the correct status |

---

## Quiz

<details>
<summary>Question 1: Your Pod has two init containers, <code>init-db</code> and <code>init-config</code>, and status shows <code>Init:1/2</code>. Which container has completed, which one is blocking startup, and what evidence should you collect first?</summary>

`Init:1/2` means the first init container has completed successfully and the second init container is running or waiting to start. A failure can show `Init:Error` or `Init:CrashLoopBackOff`. Because init containers run sequentially, the application containers have not started yet, so debugging nginx or the main app would waste time. Start with `kubectl describe pod` to inspect Events and init state, then read `kubectl logs <pod> -c init-config` to see the active init container output. If the logs show an unreachable URL, bad command, or endless wait loop, fix that setup step so it exits zero.

</details>

<details>
<summary>Question 2: A web API runs with a log-shipper sidecar. The main container is healthy, but the Pod shows <code>1/2 Ready</code> because the sidecar keeps crashing. What are the likely causes, and why can this affect Service traffic?</summary>

The sidecar may be exiting immediately, failing to read the shared log path, or failing when it tries to connect to the external log destination. The main process can still be healthy because containers have separate processes, but a crashed sidecar makes the Pod unready even without a probe. The Service normally stops routing traffic to that Pod. Diagnose the sidecar with container-specific logs and confirm the shared volume mount before changing the application.

</details>

<details>
<summary>Question 3: You need to clone content before nginx starts, serve that content, and refresh it every 60 seconds. Which patterns should you combine, and how should the containers share data?</summary>

Use an init container for the initial clone because the first copy must exist before nginx starts. Use nginx as the main container and a sidecar for the continuing refresh loop because periodic updates are runtime behavior. All three containers should share an `emptyDir` volume, with the init container writing the initial content, nginx serving the mounted directory, and the sidecar updating the same directory. This combines lifecycle ordering with a file-based communication contract.

</details>

<details>
<summary>Question 4: <code>kubectl logs mypod</code> prints <code>Defaulted container "nginx" out of: nginx, sidecar</code>. You need the sidecar logs. What happened and what do you run?</summary>

kubectl selected the first app container, nginx. Run `kubectl logs mypod -c sidecar`. If the sidecar restarted, add `--previous` to inspect its last instance.

</details>

<details>
<summary>Question 5: A legacy application writes proprietary telemetry locally, and you cannot modify its source code. Which pattern should you use to expose Prometheus-style metrics, and what tradeoff does that introduce?</summary>

Use the adapter pattern because the helper container can read the legacy output and expose a standard metrics endpoint. This keeps the main application unchanged while allowing the platform's monitoring stack to scrape a familiar format. The tradeoff is that the translation logic becomes part of the Pod's operational contract, so the adapter needs resources, logs, and version ownership. If the adapter fails, monitoring may break even when the application still serves user traffic.

</details>

<details>
<summary>Question 6: Your application talks to a database through <code>localhost:5432</code>, and a second container owns the real database endpoint and TLS details. Which pattern is this, and what failure mode should you watch during rollout?</summary>

This is the ambassador pattern because the application talks locally while the helper represents an external service. The most important failure mode is that the main app can be healthy while the local proxy is unavailable or misconfigured. During rollout, verify that the ambassador is listening on the expected local port, has the correct external target, and becomes ready before the app receives traffic. If the app must wait for the proxy to work, give the native sidecar a `startupProbe`. Use a readiness probe to gate traffic.

</details>

<details>
<summary>Question 7: You add an ephemeral container for debugging, but the command has a typo and exits immediately. Why can you not simply edit it, and how do you continue the investigation?</summary>

Ephemeral containers are appended to a running Pod through the ephemeral containers subresource and cannot be changed or removed after they are added. That restriction keeps the debugging history attached to the Pod but means mistakes remain visible in terminated state. Continue by adding a new ephemeral container with a different name and the corrected command. If you need planned helper behavior rather than temporary debugging, change the Pod template instead of using ephemeral containers.

</details>

---

## Hands-On Exercise

On a fresh Kubernetes {{exam-version ckad}} cluster, build a Pod that prepares a file, serves it and monitors it. Use a new Bash session with Docker, kind v0.33.0, a compatible kubectl and Docker Hub access. Draft each task before opening its solution. The solution blocks never write to your draft files. If you run a draft, delete its Pod before pasting the solution, because both use the same name. Run the blocks in order on this cluster only. Stop on errors and use Cleanup. If a wait times out, inspect `kubectl describe pod NAME` first.

### Setup

Use a dedicated shell with `KUBECONFIG` unset. Setup uses the pinned kind image and a private kubeconfig. A repeat start refuses to replace an active lab. Keep only lab files in `$pods_dir` and leave the context unchanged.

Ready alone can precede the first log line. The `wait_logs` helper checks snapshots for a pattern and a minimum count. It prints the matching snapshot or reports a timeout.

```bash
start_pods() {
  [[ ! -v pods_dir && ! -v KUBECONFIG && ! -v KIND_EXPERIMENTAL_PROVIDER ]] ||
    { echo "Lab or cluster settings already present. Use a fresh shell or finish Cleanup." >&2; return 1; }
  pods_daemon=$(docker info --format '{{.ID}}') && [[ -n $pods_daemon ]] ||
    { echo "Cannot identify Docker. Check the daemon." >&2; return 1; }
  pods_dir=$(mktemp -d /tmp/ckad-pods.XXXXXXXX) ||
    { echo "Cannot create a private directory in /tmp." >&2; unset pods_dir; return 1; }
  local suffix=${pods_dir: -8}
  pods_cluster=pods-ckad-pods-${suffix,,}
  unset pods_node
  export KUBECONFIG="$pods_dir/config" KIND_EXPERIMENTAL_PROVIDER=docker
  kind create cluster --name "$pods_cluster" --kubeconfig "$KUBECONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 ||
    { echo "Start failed. Stop here and follow recovery below." >&2; return 1; }
  pods_node=$(docker inspect --format '{{.Id}}' "$pods_cluster-control-plane") && [[ -n $pods_node ]] ||
    { echo "Cannot record the node ID. Follow recovery below." >&2; return 1; }
  kubectl version || { echo "Cannot reach the lab API. Run cleanup_pods." >&2; return 1; }
}
cleanup_pods() {
  [[ -v pods_dir ]] || { echo "Nothing left to clean up."; return 0; }
  local suffix=${pods_dir: -8}
  [[ $pods_dir =~ ^/tmp/ckad-pods\.[[:alnum:]]{8}$ && $KUBECONFIG == "$pods_dir/config" &&
     $KIND_EXPERIMENTAL_PROVIDER == docker && $pods_cluster == "pods-ckad-pods-${suffix,,}" ]] ||
    { echo "Lab paths or name changed. Nothing removed." >&2; return 1; }
  local daemon names node
  if ! daemon=$(docker info --format '{{.ID}}') || [[ -z $pods_daemon || $daemon != "$pods_daemon" ]]; then
    echo "Cannot confirm the original Docker daemon. Reconnect and retry." >&2; return 1
  fi
  names=$(kind get clusters) || { echo "Cannot list clusters. Retry cleanup." >&2; return 1; }
  if grep -Fx "$pods_cluster" <<<"$names" >/dev/null; then
    node=$(docker inspect --format '{{.Id}}' "$pods_cluster-control-plane") &&
      [[ -n ${pods_node:-} && $node == "$pods_node" ]] ||
      { echo "No matching node ID. Nothing removed. Follow recovery below." >&2; return 1; }
    kind delete cluster --name "$pods_cluster" --kubeconfig "$KUBECONFIG" ||
      { echo "Cluster deletion failed. Retry cleanup." >&2; return 1; }
  else
    [[ $? == 1 ]] || { echo "Cannot check cluster name. Nothing removed. Retry cleanup." >&2; return 1; }
  fi
  rm -r -- "$pods_dir" || { echo "Cannot remove the lab directory. Check permissions." >&2; return 1; }
  echo "Cleaned up $pods_cluster"
  unset pods_dir pods_cluster pods_node pods_daemon KUBECONFIG KIND_EXPERIMENTAL_PROVIDER
}
wait_logs() {
  local deadline=$((SECONDS + 60)) log count
  while (( SECONDS < deadline )); do
    log=$(kubectl logs "$1" -c "$2" --request-timeout=10s) || return 1
    count=$(grep -c "$3" <<<"$log") || [[ $? == 1 ]] || return 1
    if (( count >= $4 )); then
      printf '%s\n' "$log"
      return 0
    fi
    sleep 1 || return 1
  done
  echo "Timed out waiting for $4 matches in $1/$2. Check its logs." >&2
  return 1
}
start_pods
```

**Recovery.** Keep this shell. If setup failed, run `cleanup_pods`. If it refuses because a cluster is listed without a matching ID, check `kind get clusters` on the original daemon. If the name existed already or ownership is uncertain, leave it alone. Only if you can confirm this run created the node, record its ID with `pods_node=$(docker inspect --format '{{.Id}}' "$pods_cluster-control-plane")` and retry cleanup. After successful cleanup, restart Setup.

### File handoff

Write `$pods_dir/full-pattern.yaml` for a Pod called `full-pattern`. Use a BusyBox init container to write `Welcome to CKAD!` to `/data/index.html`. Mount the same `emptyDir` in nginx's document root and in a monitor that reads the file every ten seconds. Predict what each command will show before running it.

<details>
<summary>Solution and checks</summary>

```bash
cat > "$pods_dir/full-pattern-solution.yaml" <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: full-pattern
spec:
  initContainers:
  - name: config-init
    image: busybox
    command: ['sh', '-c', 'echo "Welcome to CKAD!" > /data/index.html && echo "Configuration written"']
    volumeMounts:
    - name: html
      mountPath: /data
  containers:
  - name: nginx
    image: nginx
    readinessProbe: {httpGet: {path: /, port: 80}}
    volumeMounts:
    - name: html
      mountPath: /usr/share/nginx/html
    ports:
    - containerPort: 80
  - name: monitor
    image: busybox
    command: ['sh', '-c', 'while true; do echo "Checking..."; cat /data/index.html; sleep 10; done']
    volumeMounts:
    - name: html
      mountPath: /data
  volumes:
  - name: html
    emptyDir: {}
EOF

# Create
kubectl create -f "$pods_dir/full-pattern-solution.yaml"
kubectl wait --for=condition=Ready pod/full-pattern --timeout=180s
kubectl logs full-pattern
kubectl exec full-pattern -- sh -c 'nginx -v'

# View current state
kubectl get pod full-pattern
kubectl get pod full-pattern -o jsonpath='{.spec.containers[0].readinessProbe.httpGet.path}{" "}{.spec.containers[0].readinessProbe.httpGet.port}{"\n"}'
kubectl logs full-pattern -c config-init
kubectl get pod full-pattern -o jsonpath='{.status.initContainerStatuses[0].state.terminated.reason}{" "}{.status.initContainerStatuses[0].state.terminated.exitCode}{"\n"}'

# Inspect the file
kubectl exec full-pattern -c monitor -- cat /data/index.html
http_body=$(kubectl exec full-pattern -c monitor -- wget -qO- http://127.0.0.1/) && echo "$http_body"
nginx_body=$(kubectl exec full-pattern -c nginx -- curl -fsS http://127.0.0.1/) && echo "$nginx_body"

# Check monitor logs
monitor_log=$(wait_logs full-pattern monitor '^Welcome to CKAD!$' 2) && echo "$monitor_log"
kubectl debug full-pattern --image=busybox:1.36 -c probe --attach=false -- wget -qO- http://127.0.0.1/
kubectl wait --for=jsonpath='{.status.ephemeralContainerStatuses[0].state.terminated.exitCode}'=0 pod/full-pattern --timeout=90s
probe_log=$(kubectl logs full-pattern -c probe) && echo "$probe_log"

# Cleanup
kubectl delete pod full-pattern
```

Compare your draft (`-`) with the solution (`+`): `diff -u "$pods_dir/full-pattern.yaml" "$pods_dir/full-pattern-solution.yaml"`

</details>

Both default selections should name nginx. The readiness check should print `/ 80`. The debug command adds a temporary container. Its log should show `Welcome to CKAD!` over localhost. Adding it requires permission on `pods/ephemeralcontainers` separately from editing Pods.

Success criteria should be evidence-based rather than hope-based. A Pod phase alone is not enough, because the learning target is the relationship between containers. Use the checklist below as the minimum evidence set, then repeat the drills until the commands feel automatic.

- [ ] Pod reaches the `Running` state successfully.
- [ ] Init container logs show `Configuration written`.
- [ ] Monitor sidecar can read the shared file from `/data/index.html`.
- [ ] The monitor log shows `Welcome to CKAD!` at least twice.
- [ ] Both HTTP clients and the debug container see the same page. The init status reads `Completed 0`.

### Drill 1: Basic Init Container (Target: 3 minutes)

Build `init-pod` with a BusyBox init step that pauses three seconds and prints a message before nginx starts. How can you read the message after the step exits?

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: init-pod
spec:
  initContainers:
  - name: init
    image: busybox
    command: ["sh", "-c", "sleep 3 && echo 'Init complete'"]
  containers:
  - name: main
    image: nginx
EOF

# View current state
kubectl get pod init-pod

# Wait for readiness
kubectl wait --for=condition=Ready pod/init-pod --timeout=60s

# Check init logs
kubectl logs init-pod -c init

# Cleanup
kubectl delete pod init-pod
```

</details>

### Drill 2: Basic Sidecar (Target: 3 minutes)

Build `sidecar-pod` with nginx and a BusyBox helper that prints a heartbeat every five seconds. List the declared containers, then check whether both are ready and read the heartbeat.

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: sidecar-pod
spec:
  containers:
  - name: main
    image: nginx
  - name: sidecar
    image: busybox
    command: ["sh", "-c", "while true; do echo 'Sidecar running'; sleep 5; done"]
EOF

kubectl get pod sidecar-pod -o jsonpath='{.spec.containers[*].name}{"\n"}'

# Wait for pod to be ready
kubectl wait --for=condition=Ready pod/sidecar-pod --timeout=60s
kubectl get pod sidecar-pod -o jsonpath='{range .status.containerStatuses[*]}{.name}={.ready}{"\n"}{end}'

# Check sidecar logs
wait_logs sidecar-pod sidecar '^Sidecar running$' 1

# Cleanup
kubectl delete pod sidecar-pod
```

</details>

### Drill 3: Shared Volume (Target: 4 minutes)

Build `shared-vol` with a writer that appends timestamps every five seconds and a reader that tails the same file. Check the first two distinct timestamps against the file. The second shows that a later append is visible through the shared volume. If they differ, inspect both mounts.

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: shared-vol
spec:
  containers:
  - name: writer
    image: busybox
    command: ["sh", "-c", "while true; do date >> /shared/log.txt; sleep 5; done"]
    volumeMounts:
    - name: shared
      mountPath: /shared
  - name: reader
    image: busybox
    command: ["sh", "-c", "until test -s /shared/log.txt; do sleep 1; done; exec tail -n +1 -F /shared/log.txt"]
    volumeMounts:
    - name: shared
      mountPath: /shared
  volumes:
  - name: shared
    emptyDir: {}
EOF

# Wait for pod to be ready
kubectl wait --for=condition=Ready pod/shared-vol --timeout=60s
reader_log=$(wait_logs shared-vol reader . 2) && echo "$reader_log"
reader_stamps=$(head -n 2 <<<"$reader_log")
writer_stamps=$(kubectl exec shared-vol -c writer -- head -n 2 /shared/log.txt) && echo "$writer_stamps"
[[ $reader_stamps == "$writer_stamps" && $reader_stamps == *$'\n'* &&
   ${reader_stamps%%$'\n'*} != "${reader_stamps#*$'\n'}" ]] ||
  { echo "Expected two distinct matching timestamps." >&2; false; }

# Cleanup
kubectl delete pod shared-vol
```

</details>

### Drill 4: Init Waiting for Service (Target: 5 minutes)

Build `wait-pod` so nginx waits for the DNS record of `wait-svc`. Start without the Service. Predict whether the lookup exits successfully, whether a search for `Address:` matches, and whether nginx starts. Create the Service only after checking all three.

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: wait-pod
spec:
  initContainers:
  - name: wait
    image: busybox:1.36
    command: ['sh', '-c', 'name=wait-svc.$(cat /var/run/secrets/kubernetes.io/serviceaccount/namespace).svc.cluster.local; until nslookup "$name" 2>&1 | grep -q "^Name:"; do echo waiting; sleep 2; done; nslookup "$name"']
  containers:
  - name: main
    image: nginx
EOF

kubectl wait --for=jsonpath='{.status.initContainerStatuses[0].started}'=true pod/wait-pod --timeout=90s
kubectl exec wait-pod -c wait -- sh -c 'nslookup wait-svc.default.svc.cluster.local; echo "lookup exit=$?"'
kubectl exec wait-pod -c wait -- sh -c 'nslookup wait-svc.default.svc.cluster.local 2>&1 | grep -q "Address:" && echo "Address: matched"'
kubectl get pod wait-pod -o jsonpath='{.status.initContainerStatuses[0].state}{" Initialized="}{.status.conditions[?(@.type=="Initialized")].status}{"\n"}'
kubectl logs wait-pod -c wait
kubectl create svc clusterip wait-svc --tcp=80:80

# Wait for pod to be ready
kubectl wait --for=condition=Ready pod/wait-pod --timeout=60s
answer=$(kubectl logs wait-pod -c wait) && echo "$answer"
service_ip=$(kubectl get svc wait-svc -o jsonpath='{.spec.clusterIP}') && echo "$service_ip"
kubectl get pod wait-pod -o jsonpath='{.status.initContainerStatuses[0].state.terminated.reason}{" "}{.status.containerStatuses[0].ready}{"\n"}'

# Cleanup
kubectl delete pod wait-pod
kubectl delete svc wait-svc
```

The first lookup should report a missing name. The second matches the DNS server's address. The running init step and `Initialized=False` show that nginx must wait. After creation, compare the answer with the ClusterIP and check for `Completed true`.

</details>

### Drill 5: Ambassador Pattern (Target: 5 minutes)

Build `ambassador-pod` so the main container calls a local nginx listener every ten seconds. Account for a slow image pull. This stand-in serves a page locally. A real ambassador would forward requests to an external dependency. The readiness probe repeats the request so later failures can make the Pod unready.

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: ambassador-pod
spec:
  containers:
  - name: main
    image: busybox
    command: ["sh", "-c", "until wget -qO- http://127.0.0.1:80/; do sleep 1; done; while sleep 10; do wget -qO- http://127.0.0.1:80/; done"]
    readinessProbe:
      exec:
        command: ["wget", "-qO-", "http://127.0.0.1:80/"]
      periodSeconds: 1
  - name: proxy
    image: nginx
    ports:
    - containerPort: 80
EOF

# Wait for pod to be ready
kubectl wait --for=condition=Ready pod/ambassador-pod --timeout=60s
kubectl get pod ambassador-pod -o jsonpath='{.spec.containers[0].readinessProbe.exec.command[*]}{"\n"}'
wait_logs ambassador-pod main 'Welcome to nginx!' 1

# Cleanup
kubectl delete pod ambassador-pod
```

</details>

### Drill 6: Complete Multi-Container Challenge (Target: 8 minutes)

Exercise scenario: create a Pod named `app-complete` with an init container that writes `/data/config.txt`, an nginx container that serves the mounted data directory, and a sidecar that reads the config file every five seconds. Draft `$pods_dir/app-complete.yaml` from memory first, then compare your work with the solution. The success signal is not only that the Pod runs; it is that each container proves its role through observable output.

<details>
<summary>Solution</summary>

```bash
cat > "$pods_dir/app-complete-solution.yaml" <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: app-complete
spec:
  initContainers:
  - name: init
    image: busybox
    command: ["sh", "-c", "echo 'Config loaded' > /data/config.txt && echo 'Configuration written'"]
    volumeMounts:
    - name: data
      mountPath: /data
  containers:
  - name: nginx
    image: nginx
    readinessProbe: {httpGet: {path: /config.txt, port: 80}}
    volumeMounts:
    - name: data
      mountPath: /usr/share/nginx/html
  - name: monitor
    image: busybox
    command: ["sh", "-c", "while true; do cat /data/config.txt; sleep 5; done"]
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    emptyDir: {}
EOF
kubectl create -f "$pods_dir/app-complete-solution.yaml"
kubectl wait --for=condition=Ready pod/app-complete --timeout=60s
kubectl get pod app-complete
kubectl get pod app-complete -o jsonpath='{.spec.containers[0].readinessProbe.httpGet.path}{" "}{.spec.containers[0].readinessProbe.httpGet.port}{"\n"}'
kubectl logs app-complete -c init
config_body=$(kubectl exec app-complete -c monitor -- wget -qO- http://127.0.0.1/config.txt) && echo "$config_body"
config_log=$(wait_logs app-complete monitor '^Config loaded$' 2) && echo "$config_log"
kubectl delete pod app-complete
```

Compare your draft (`-`) with the solution (`+`): `diff -u "$pods_dir/app-complete.yaml" "$pods_dir/app-complete-solution.yaml"`

</details>

### Cleanup

Remove this run's cluster and files. Repeat cleanup to check that it has nothing left to remove.

```bash
lab_name=$pods_cluster lab_path=$pods_dir
cleanup_pods
cleanup_pods
```

---

## Learner check

Why can a DNS server address appear even when a Service is missing? Which init entries can use probes, and which probe would make the next container wait?

<details>
<summary>Check your reasoning</summary>

The resolver address identifies the server that answered the query. Look for the Service name and its ClusterIP instead. Regular init containers use their exit status. Native sidecars support probes, and a startup probe gates the next step.

</details>

## Sources

- [Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/)
- [Init containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/)
- [Sidecar containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/)
- [Pod lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Ephemeral containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/)
- [emptyDir volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#emptydir)
- [Debug a running Pod](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)
- [kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)
- [kubectl exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/)
- [kubectl wait](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/)
- [Pod API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/)
- [Effective Pod requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/resource-management/effective-pod-requests-limits/)
- [Pod-level requests](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification)
- [Readiness probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#readiness-probe)
- [nginx listen addresses](https://nginx.org/en/docs/http/ngx_http_core_module.html#listen)
- [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
- [Share a process namespace](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/share-process-namespace/)
- [Debug init containers](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-init-containers/)
- [Pod and container logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/)
- [JSONPath](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/jsonpath/)
- [kubectl run](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/)
- [kubectl debug](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/)

## Next Module

[Module 1.4: Volumes for Developers](../module-1.4-volumes/) - Persistent and ephemeral storage patterns.
