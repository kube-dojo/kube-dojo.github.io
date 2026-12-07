---
title: "Module 1.3: Pods - The Atomic Unit"
slug: prerequisites/kubernetes-basics/module-1.3-pods
revision_pending: false
sidebar:
  order: 4
lab:
  id: "prereq-k8s-1.3-pods"
  url: "https://killercoda.com/kubedojo/scenario/prereq-k8s-1.3-pods"
  duration: "25 min"
  difficulty: "beginner"
  environment: "kubernetes"
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 65–90 minutes (reading, quiz and local practice)
>
> **Prerequisites**: [Module 1.2: kubectl Basics](../module-1.2-kubectl-basics/). For the local exercise, have Bash 4 or later, kind, a local Docker engine, kubectl and curl.

---

## What You'll Be Able to Do
- Diagnose Pod lifecycle failures, including `Pending`, `ImagePullBackOff`, `CreateContainerConfigError`, `CrashLoopBackOff`, and `OOMKilled`, by combining events, logs, exit codes, and native `kubectl` inspection commands.
- Design multi-container Pods that use sidecar, ambassador, adapter and init container patterns. Explain when to use shared `emptyDir`, `localhost` and an ephemeral debug container.
- Evaluate requests, limits, Quality of Service classes, CFS throttling, OOM killer behavior, taints, tolerations, affinity, and anti-affinity when predicting how Pods schedule and survive resource pressure.
- Implement declarative Pod manifests with labels, annotations, volumes, probes, `securityContext` and service accounts.
- Compare naked Pods and imperative commands with controller-managed, Git-backed declarative workflows, and justify when a temporary Pod is useful versus when a Deployment or Job is required.

## Why This Module Matters

Suppose your team puts a checkout API and a batch report generator in one Pod because the two programs used to run on one server. Every additional replica for checkout traffic now includes another report generator. A web server and a helper that writes files for it have a different relationship. Each new server needs its own copy of that helper. In the exercise, you will build that pair and compare a web response with the file its neighbor wrote.

A Pod is the smallest deployable unit in Kubernetes. The scheduler places the whole Pod on one node, the kubelet starts and watches its containers, and workload controllers create replacement Pods when their desired state calls for them. The placement and replacement boundary explains why some processes belong together and others need separate Pods.

## From Containers to Pods: The Sandbox Boundary
On Linux, namespaces control what processes see. A network namespace gives them a view of interfaces, routes and ports. A mount namespace gives them a view of filesystems. Control groups, or cgroups, account for and constrain resource use.

After the scheduler binds a Pod to a node, the kubelet asks the container runtime to set up a Pod sandbox before it starts the application containers. Containers in an ordinary Pod share the network namespace. They reach each other through `localhost` and have their own filesystems. Mounting the same volume into both containers shares files, as the diagram shows.

```mermaid
flowchart TD
    subgraph Pod["One Pod on one node"]
        Web["Web server"]
        Writer["Content writer"]
        Scratch[("Shared emptyDir volume")]
        Writer -->|"writes /data/index.html"| Scratch
        Scratch -->|"mounted at web root"| Web
        Writer -->|"HTTP over shared loopback"| Web
    end
```

On a Linux node, a runtime can use a small pause container to keep the sandbox namespaces alive. A single app container can restart within that sandbox and keep the Pod's IP. Whether the Pod is ready to serve traffic is a separate condition. Replacing the Pod creates a new object with a different UID and may give it a different IP.

**Pause and predict.** Two containers in one Pod try to listen on the same TCP address and port without socket sharing. What happens to the second listener?

<details>
<summary>Check your prediction</summary>

The second bind fails with an address-in-use error. The two processes share the same network namespace and therefore compete for the same socket address.

</details>

The runtime sets up the Pod network through the node's network plugin. A sandbox setup failure can prevent any application container from starting. The Pod's Events can then identify a sandbox or network failure before there are application logs.

## Lifecycle, Conditions, and Health Signals
A Pod has a lifecycle, and its high-level phase is the first clue. `Pending` means the API server accepted the object and one or more containers are still being set up. The delay may be in scheduling, pulling an image or creating the sandbox. `Running` means the Pod is bound to a node, its containers have been created, and at least one is running or starting or restarting. `Succeeded` and `Failed` describe terminal Pods. `Unknown` typically means the control plane could not get the Pod's state from the node.

Conditions provide the detail that phases omit. `PodScheduled` reports whether the Pod has been placed on a node. `Initialized` includes completion of regular init containers. `ContainersReady` reports container readiness. `Ready` also incorporates any configured Pod readiness gates. A Pod can be `Running` with `Ready=False` while a web application opens its database connections and fails its readiness probe.

```mermaid
flowchart TD
    Start((Pod Starts)) --> Startup["Startup Probe"]
    Startup -- Failure threshold reached --> Restart1["Kill container and apply restart policy"]
    Startup -- Succeeds --> Liveness["Liveness probe"]
    Startup -- Succeeds --> Readiness["Readiness probe"]
    Liveness -- Failure threshold reached --> Restart2["Kill container and apply restart policy"]
    Readiness -- Failure threshold reached --> Unready["Mark container unready"]
    Readiness -- Success threshold reached --> Ready["Mark container ready"]
```

The diagram assumes a startup probe is configured. Until it succeeds, the kubelet holds back the liveness and readiness probes. A liveness probe detects a condition that restarting can fix, such as a deadlocked server. A readiness probe asks whether the container can serve traffic now. For ordinary Services, a Pod that becomes unready ceases to be an eligible backend for new traffic. Its endpoint can remain in the EndpointSlice marked unready.

`initialDelaySeconds` delays the first probe, `periodSeconds` sets the interval, and `failureThreshold` counts consecutive failures before the kubelet acts. `successThreshold` can require several successes to mark readiness again. Its value for liveness and startup probes must be 1. In an illustrative web service that takes 70 seconds to start, a liveness probe that starts at 20 seconds and reaches its failure threshold before 70 seconds can interrupt every boot. **Lesson advice.** Give startup its own probe window. Choose a liveness signal that a restart can fix, and a readiness signal that reflects whether the app can serve.

**Pause and predict.** A web Pod is `Running`. Liveness succeeds while readiness fails during a database migration. Which signal should change new Service traffic, and why?

<details>
<summary>Check your prediction</summary>

Readiness should make the Pod ineligible for new traffic from an ordinary Service. Readiness failure by itself leaves the existing container running. Restarting it would not complete the migration.

</details>

A Pod bound to a lost node does not move to another node. The same Pod can survive a container restart, but recovery on another node requires a new Pod. A workload controller such as a Deployment or Job can create one. A directly created Pod without a workload controller is often called a naked Pod.

## Writing declarative Pod manifests

An imperative command asks the API to do something now. A declarative manifest records the desired object in YAML so your team can review and reapply it. A controller creates replacement Pods based on its workload specification, including its Pod template. An edit made only to a running Pod never updates that template.

The core Pod shape has four top-level parts: `apiVersion`, `kind`, `metadata` and `spec`. A label can be used in a selector. An annotation carries extra information without contributing to selection. The spec describes the containers, volumes, placement rules, identity and lifecycle settings.

### Read the web logger manifest

Start with this illustrative one-container Pod. The API knows it is a Pod from `apiVersion` and `kind`. `metadata` names it. `spec.containers` gives the kubelet one named container and an image to run. The exercise applies a version of this manifest with the image pinned by digest.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-logger
spec:
  containers:
    - name: nginx-server
      image: nginx
```

The exercise's web logger separates the job of writing the page from the job of serving it. Before you read the full manifest in Task 1, use this map to predict what each field does.

| What to check | Fields in the exercise | Consequence |
| --- | --- | --- |
| Identify the workload | `metadata.labels` and `metadata.annotations` | A label identifies the app for selection. The annotation records the purpose of this instance. |
| Share one file | `spec.volumes` and each container's `volumeMounts` | Both containers mount the same named `emptyDir`. The writer creates `/data/index.html` and nginx reads that file in its document root. |
| Mark the web server ready | `readinessProbe` | The probe requests the generated page over HTTP. An HTTPS endpoint would require `scheme: HTTPS`. Readiness can fail while the web server process is running. |
| Set a workload identity | `serviceAccountName` and `automountServiceAccountToken` | The Pod names a service account. It disables mounting the API token because serving the page requires no API calls. |
| Limit the writer's privileges | `spec.securityContext` and the writer's `securityContext` | The volume group lets the non-root writer access the shared directory. The writer has a read-only root filesystem and writes to the volume. |

**Lesson advice.** For a disposable connectivity test, `kubectl run` can create a temporary Pod. Use `--dry-run=client -o yaml` to draft the object for inspection. Keep your intended production configuration in the reviewed manifest and controller template so that replacements inherit the same settings.

## Scheduling, resources and Quality of Service

Scheduling checks each eligible node against the Pod's requested resources and placement rules. A Pod requesting more memory than any eligible node can fit stays unscheduled, even if the cluster has enough capacity in aggregate. The scheduler accounts for requests on each node. A lightly used node can still lack room for the new request.

A CPU request counts toward scheduling and influences the container's CPU share under contention. A CPU limit can throttle the container once it uses its quota. Linux's CFS bandwidth control is the mechanism behind that quota on Linux nodes. A memory limit can lead to an OOM kill when a process allocates beyond the cgroup's memory boundary. That is a different failure from a kubelet evicting an entire Pod under node memory pressure.

For the container-level resource settings shown here, Kubernetes classifies a Pod's Quality of Service (QoS) like this:

| Class | CPU and memory settings |
| --- | --- |
| `Guaranteed` | Every container, including init containers, has positive CPU and memory requests and limits. Each request equals its corresponding limit. |
| `BestEffort` | No container specifies any CPU or memory request or limit. |
| `Burstable` | The remaining cases, such as a Pod with a memory request below its limit. |

If you set a resource limit without its request and admission provides no default request, Kubernetes copies that limit into the request. **Lesson advice.** Use the admitted object to classify a Pod.

During node-pressure eviction the kubelet compares whether usage exceeds requests, then Pod priority, then usage relative to requests. The QoS class helps you reason about these comparisons. A label such as `Guaranteed` gives no immunity from a container's own memory limit.

| Placement control | What it changes | Example |
| --- | --- | --- |
| Taint and toleration | A `NoSchedule` taint rules out Pods lacking a matching toleration. The toleration allows placement without requiring it. | A node pool reserved for a class of workloads. |
| Node affinity | Pod rules require or prefer nodes with particular labels. | A node pool labeled for the required hardware. |
| Pod affinity | Pod rules use other Pods' labels and a topology domain to require or prefer proximity. | Two components placed together to reduce latency. |
| Pod anti-affinity | Pod rules use other Pods' labels to require or prefer separation across a topology domain. | Web replicas spread across hosts. A hard rule can leave a replica unscheduled if too few hosts qualify. |

**Pause and predict.** A Deployment asks for three web replicas. Exactly two nodes are eligible. Hard Pod anti-affinity permits one matching replica per host. What happens to the third replica? What changes if the same rule is a preference?

<details>
<summary>Compare the hard rule and the preference</summary>

The third Pod stays unscheduled under the hard rule. A preference lets the scheduler consider placing it on an occupied host. **Lesson advice.** Choose the hard rule when two replicas sharing one host is unacceptable. Otherwise weigh the added capacity of a third replica against the risk of losing two replicas with one host.

</details>

## Multi-container patterns, storage and security

One application container per Pod is the usual starting point. **Lesson advice.** Use the helper's job to decide whether it belongs with the application.

| Pattern | Example | Reason to share the Pod |
| --- | --- | --- |
| Sidecar | A log helper reads a legacy app's logs from a shared volume and writes them to stdout. | The helper needs the app's local files and is replaced with this Pod. |
| Ambassador | A local proxy forwards outbound requests for the application. | The application reaches its proxy over loopback. |
| Adapter | A converter reads the app's custom metrics and exposes a standard format. | The converter can read data exposed locally by the app. |
| Regular init container | A setup process writes a configuration file into a volume. | Initialization finishes before the app needs the file. |

An ambassador receives an app's outgoing request and forwards it. An adapter changes the format of data before another tool reads it. In a checkout app, a proxy that forwards calls to a remote payment API is an ambassador. A helper that converts checkout counters into a format the monitoring system expects is an adapter.

Regular init containers run in order, and each must succeed before startup proceeds. An init command that keeps running can hold up the whole application. To keep a helper running with the app, a Pod can use a native sidecar. In this illustrative Pod spec fragment, the container-level `restartPolicy: Always` is what makes the entry under `initContainers` a native sidecar.

```yaml
spec:
  initContainers:
    - name: log-forwarder
      image: example.invalid/checkout/log-forwarder
      restartPolicy: Always
  containers:
    - name: checkout
      image: example.invalid/checkout/app
```

The kubelet starts the native sidecar before continuing the init sequence and keeps it running alongside the app. The exercise's content writer uses the sidecar pattern as an ordinary app container.

Ephemeral containers attach to an existing Pod for troubleshooting. For example, an operator with access to the Pod's ephemeral containers subresource can use `kubectl debug` with the Pod name and `--image` to add a debugging image when the app image has no shell. The debugging container can check the Pod network and has no automatic restart.

Storage follows the lifetime of the data. A fresh container has a fresh writable layer. An `emptyDir` survives a container restart and goes away when Kubernetes removes the Pod from its node. A PersistentVolume has a lifecycle independent of an individual Pod. A `hostPath` volume exposes a path on the node itself.

The security context controls how a container runs. `runAsNonRoot` rejects an attempt to start a container as UID 0. For an unprivileged container like the writer, `allowPrivilegeEscalation: false` sets Linux's no-new-privileges flag for the process. `readOnlyRootFilesystem` makes the root filesystem read-only. Dropping Linux capabilities removes specific privileges. **Lesson advice.** Match these settings to the image and the application's write paths. If a non-root app with a read-only root needs writable files at `/tmp`, give it a dedicated writable volume there.

## Diagnosing Pod failures without guessing

**Lesson advice.** Inspect the Pod before assuming the application ran. Start with `kubectl get pod` to find the Pod and `kubectl describe pod` to see conditions, container states and Events. Use the signal that matches the last step that reached execution.

| Signal | What it tells you | Lesson advice for the next check |
| --- | --- | --- |
| `Pending` with `PodScheduled=False` | The Pod is still waiting for a node. | Read the scheduling Events for resource or placement constraints. |
| `ErrImagePull` or `ImagePullBackOff` | The kubelet failed to pull the image. Backoff delays another attempt. | Read the pull error. Check the image name and tag, and check the pull credentials if the registry is private. |
| `CreateContainerConfigError` | The kubelet hit a configuration error while preparing a container. | Check the named configuration object or reference in Events. A missing key in a required ConfigMap environment reference can prevent startup. |
| `CrashLoopBackOff` | A container is repeatedly failing and Kubernetes is delaying another restart. | Read the last state. Use `kubectl logs <pod-name> --previous` to read the last terminated instance if it emitted logs. Add `-c <container-name>` for the affected container. |
| `OOMKilled` | The runtime reports an out-of-memory termination. | Compare the termination reason and exit code with the configured limit and available memory evidence. Exit code 137 alone is consistent with termination by `SIGKILL`. The reported reason is the stronger clue. |

### Worked diagnosis. Find the last failed step

Suppose the checkout worker has started and stopped several times. Here are illustrative excerpts from `kubectl describe pod checkout-worker` and `kubectl logs checkout-worker --previous`, in that order.

```text
State:          Waiting
  Reason:       CrashLoopBackOff
Last State:     Terminated
  Reason:       Error
  Exit Code:    1
Restart Count:  2
```

```text
cat: can't open '/config/queue': No such file or directory
```

The last state shows that a process ran and exited. The previous logs identify the path it tried to read. **Lesson advice.** Check the container's mount and expected filename before changing its restart policy. If the image had failed to pull, begin with the Events for that attempt because there would be no logs from the failed start.

For a running container, `kubectl exec` runs a command inside it when that executable is available. `kubectl port-forward` brings a Pod port to a local listener so you can test the selected Pod directly. These checks answer different questions. One checks from inside a container. The other can test the Pod without configuring a Service.

## Patterns and anti-patterns

**Lesson advice.** Choose the object based on how the workload should recover. Keep independently scaled applications in separate Pods. Put a long-running, replicated API in a Deployment, or a task that should finish in a Job. Use a naked Pod for a temporary inspection and remove it when finished. Keep the durable change in the controller template.

<details>
<summary>Did you know? The API allows a few changes to a Pod spec</summary>

The API allows image updates on an existing Pod. It restricts most other spec changes, such as changing the volumes. A change to a Deployment's Pod template creates a replacement rollout and keeps that template available for later replacement Pods.

</details>

## Common Mistakes

| Pattern to avoid | Why it causes trouble | Lesson advice |
| --- | --- | --- |
| Put a periodic report generator in every API replica | Scaling the API starts more copies of the report generator. | Run it as a separate batch workload. |
| Use dependency readiness as liveness | A failed liveness probe can restart a healthy process waiting for a dependency. | Use readiness for the dependency, and keep liveness focused on faults restart can fix. |
| Treat requests as current consumption | The scheduler places Pods from requests, even when actual use is lower. | Size requests from observed workload needs and revisit them as the workload changes. |
| Treat a version tag as an immutable image | A tag can move. A digest identifies image content. | Pin the digest when replacements must use the exact same image. |

## Quiz

<details>
<summary>1. Scenario: Your team deploys a Pod that stays <code>Pending</code> for 20 minutes. <code>kubectl describe pod api</code> shows insufficient CPU and a node affinity mismatch. What layer failed, and what should you change first?</summary>

**Answer.** The Pod is unscheduled. The scheduler needs an eligible node that satisfies both the requested CPU and the placement rule. Application logs cannot explain this scheduling decision. **Lesson advice.** Check the reason for the hard affinity and the CPU request. When both reflect real constraints, supply capacity on a node that meets them.
</details>

<details>
<summary>2. Scenario: A legacy application writes audit logs only to <code>/var/log/app.log</code>, but the platform collects stdout. How should you design the Pod without changing the application code?</summary>

**Answer.** **Lesson advice.** Use a log sidecar and mount one `emptyDir` in both containers. When the application writes a file inside the mount, the helper can read it and send new lines to stdout. This pairs one helper with each copy of the app.
</details>

<details>
<summary>3. On startup, a slow web process keeps restarting at roughly the same point during cache loading. Which probe would give it a startup window? What do the other probes check once startup succeeds?</summary>

**Answer.** A startup probe can keep liveness and readiness checks from running until the process has started. After that, liveness checks for faults a restart can fix, and readiness reports whether the process can serve traffic now. **Lesson advice.** Check whether the restart timing matches the liveness failure threshold before changing the probes.
</details>

<details>
<summary>4. Scenario: A container restarts repeatedly with no useful application logs. The last state shows <code>Reason: OOMKilled</code> and <code>Exit Code: 137</code>. What happened, and how do requests and limits influence the fix?</summary>

**Answer.** The reported reason identifies an out-of-memory kill. The exit code is consistent with that termination. The memory request affects placement. The limit constrains memory allocation. **Lesson advice.** Inspect the limit and memory usage before changing the request or limit. A growing memory footprint and a stable workload sized below its baseline consumption call for different fixes.
</details>

<details>
<summary>5. Scenario: A security review rejects a Pod because the image starts as root and has a writable filesystem. What manifest fields reduce the risk, and what side effect should you plan for?</summary>

**Answer.** **Lesson advice.** Choose an image that runs as a non-root user and enforce that with `runAsNonRoot`. A read-only root filesystem prevents writes to the container's root filesystem. Give the app a writable `emptyDir` mount at the path where it writes scratch files. The process also needs permissions on the mount.
</details>

<details>
<summary>6. Scenario: Two containers in one Pod need to communicate. One serves HTTP on port 80, and the other scrapes it every few seconds. What address should the scraper use, and what mistake must it avoid?</summary>

**Answer.** The scraper can use `http://localhost:80` because the two containers share the Pod's network namespace. The request travels over the shared loopback interface. **Lesson advice.** If the scraper needs a listener too, give it a separate port so it can bind alongside the server.
</details>

<details>
<summary>7. Scenario: An engineer hotfixes a naked Pod with an imperative command during an incident, but the change never reaches Git. A node failure happens later. What should you expect, and what workflow prevents it?</summary>

**Answer.** A naked Pod has no workload controller to replace it on another node. Recreating it from the old manifest restores the old configuration. **Lesson advice.** Put the hotfix in the reviewed workload manifest so a controller can use the updated template to create replacements.

</details>

<details>
<summary>8. A helper must prepare a file before the app starts. Another helper converts the app's custom metrics continuously. A person debugging the live Pod needs tooling missing from the image. Which container type fits each job?</summary>

**Answer.** **Lesson advice.** Use a regular init container for the finite file preparation. The metrics helper acts as a long-running adapter and can run alongside the app. Use an ephemeral container for temporary live diagnosis. That keeps the debug tooling out of the steady workload specification.
</details>

<details>
<summary>9. Three Pods show <code>ImagePullBackOff</code>, <code>CreateContainerConfigError</code> and <code>CrashLoopBackOff</code>. When is a previous container log the best lead? What do you check first for the other two?</summary>

**Answer.** **Lesson advice.** Use the previous log for the Pod that had a container run and fail. For the image pull, read Events for the image name and pull error. For container configuration, read Events for the failed reference, such as a missing ConfigMap key used for an environment variable. These failures can occur before the app produces any logs.

</details>

<details>
<summary>10. A Pod has two containers. The web container sets positive CPU and memory requests equal to its limits. The helper sets neither. What is the Pod's QoS class? Could the web container slow down when it reaches its CPU quota without restarting?</summary>

**Answer.** For these container-level settings the Pod is `Burstable`. A `Guaranteed` Pod needs matching positive CPU and memory requests and limits for both containers. CPU quota enforcement can throttle the web container while it keeps running.

</details>

## Hands-On Exercise: Debug a web logger

A checkout team's internal status page is blank and its worker keeps restarting. In this practice scenario, you build the page server and its content writer, confirm which check controls readiness, and distinguish two restart causes. The browser lab above offers 25 minutes of practice creating, inspecting and deleting Pods in a prepared environment. The local exercise below includes shared storage, network checks and memory-limit diagnosis.

### Setup

Use a dedicated Bash terminal and a local Docker engine you control. Keep the terminal and Docker context until cleanup. Run the blocks in order and stop at the first unexpected error. Setup prints a new kind cluster name and a private workspace. `podctl` passes the private kubeconfig and context to each kubectl invocation.

**Version snapshot, 2026-12-07.** Use kind v0.33.0 and a kubectl 1.37 client. Setup uses the kind release's Kubernetes v1.37.0 node image by digest. The native sidecar API used above is stable in this minor. Compare the client and server reported by `podctl version` with this snapshot. The application images also use digests so repeated attempts use the same content.

<details>
<summary>Create a disposable cluster</summary>

```bash
pods_setup() {
  if [[ -n ${PODS_DIR:-} || -n ${DOCKER_HOST:-} ]]; then
    printf 'Use a fresh terminal with no DOCKER_HOST override.\n' >&2
    return 1
  fi
  local endpoint clusters suffix
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  if [[ $endpoint != unix://* ]]; then
    printf 'Select your local Docker Unix socket before proceeding.\n' >&2
    return 1
  fi
  PODS_DAEMON=$(docker info --format '{{.ID}}') && [[ -n $PODS_DAEMON ]] || return 1
  PODS_DIR=$(mktemp -d "${TMPDIR:-/tmp}/pods-lab.XXXXXXXX") || return 1
  suffix=${PODS_DIR##*.}
  PODS_CLUSTER=pods-lab-${suffix,,}
  PODS_CONFIG=$PODS_DIR/config
  PODS_NS=pods-practice
  PODS_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  PODS_BUSYBOX=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
  PODS_NODE=
  PODS_NS_UID=
  printf 'Lab cluster: %s\nPrivate workspace: %s\n' "$PODS_CLUSTER" "$PODS_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$PODS_CLUSTER" <<<"$clusters"; then
    printf 'The cluster name already exists. Stop here.\n' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$PODS_CLUSTER" \
    --kubeconfig "$PODS_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  PODS_NODE=$(docker inspect --type container --format '{{.Id}}' "$PODS_CLUSTER-control-plane") || return 1
  [[ $PODS_NODE =~ ^[0-9a-f]{64}$ ]]
}
podctl() {
  [[ -n ${PODS_NODE:-} && -s $PODS_CONFIG ]] || {
    printf 'Complete setup first.\n' >&2
    return 1
  }
  command kubectl --kubeconfig "$PODS_CONFIG" --context "kind-$PODS_CLUSTER" "$@"
}
pods_setup && podctl version
```

</details>

Read the client and server versions before continuing. Setup records the Docker daemon ID and the ID of the new control-plane container. These identify what cleanup may remove.

<details>
<summary>If the cluster cannot start</summary>

**Lesson advice.** Read the first error. Check the Docker connection if the server could not answer. Check registry access if kind could not fetch the node image. If kind created a cluster before setup could record its node ID, keep the cluster name and workspace and identify the node before any manual cleanup.

</details>

### Task 1. Create a Pod with a shared directory

Create a namespace and a service account, then apply a Pod with nginx and a BusyBox writer. Before opening the solution, sketch which filesystem path each container sees and which volume name connects the paths. Predict what the web readiness check sees before the writer creates the page.

<details>
<summary>Hint for the shared file</summary>

**Lesson advice.** Use one `emptyDir` name in both mounts. The nginx mount points to the document root. The writer uses `/data` and needs write permission there even though its root filesystem is read-only.

</details>

<details>
<summary>Create and inspect the manifest</summary>

```bash
PODS_NS_UID=$(podctl create namespace "$PODS_NS" -o jsonpath='{.metadata.uid}') &&
  [[ -n $PODS_NS_UID ]] &&
  podctl -n "$PODS_NS" create serviceaccount pods-practice
cat > "$PODS_DIR/web.yaml" <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: web-logger
  labels:
    app: web-logger
  annotations:
    lesson.kubedojo.io/purpose: shared-page
spec:
  serviceAccountName: pods-practice
  automountServiceAccountToken: false
  securityContext:
    fsGroup: 10001
  volumes:
    - name: html
      emptyDir: {}
  containers:
    - name: nginx-server
      image: $PODS_NGINX
      readinessProbe:
        httpGet:
          path: /index.html
          port: 80
        periodSeconds: 2
      volumeMounts:
        - name: html
          mountPath: /usr/share/nginx/html
          readOnly: true
    - name: content-writer
      image: $PODS_BUSYBOX
      command: ["sleep", "3600"]
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
        runAsGroup: 10001
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      volumeMounts:
        - name: html
          mountPath: /data
YAML
podctl -n "$PODS_NS" apply -f "$PODS_DIR/web.yaml"
podctl -n "$PODS_NS" wait --for=jsonpath='{.status.phase}'=Running pod/web-logger --timeout=120s
podctl -n "$PODS_NS" wait --for=jsonpath='{.status.containerStatuses[?(@.name=="content-writer")].ready}'=true \
  pod/web-logger --timeout=30s
podctl -n "$PODS_NS" wait --for=condition=Ready=false pod/web-logger --timeout=30s
podctl -n "$PODS_NS" get pod web-logger
```

</details>

Expect `Running` with `1/2` ready once the writer has started. The web server's readiness probe requests a file the writer has yet to create. The first command recorded the namespace UID for cleanup.

<details>
<summary>If the Pod has not reached Running</summary>

**Lesson advice.** Read Events with `podctl -n "$PODS_NS" describe pod web-logger`. A scheduling warning or image pull error points to a different step than the expected readiness failure.

</details>

### Task 2. Make the page available and prove both paths

Write this run's cluster name into the shared file. Test the web server from inside the writer and then through a tunnel from your workstation. Before running the solution, say why the first request can use loopback and why the writer's directory path differs from the server's. Each request should return the same marker.

<details>
<summary>Hint for testing both boundaries</summary>

**Lesson advice.** Use the writer's mount to create the file. After the probe succeeds, use the writer's `wget` to test the Pod loopback. Use a separate port-forward to test the same server from your terminal.

</details>

<details>
<summary>Write the marker and test the Pod network</summary>

```bash
podctl -n "$PODS_NS" exec web-logger -c content-writer -- /bin/sh -c \
  'printf "%s\n" "$1" > /data/index.html' sh "$PODS_CLUSTER"
podctl -n "$PODS_NS" wait --for=condition=Ready pod/web-logger --timeout=45s
PODS_RESPONSE=$(podctl -n "$PODS_NS" exec web-logger -c content-writer -- \
  wget -T 5 -qO- http://127.0.0.1:80/index.html) &&
  [[ $PODS_RESPONSE == "$PODS_CLUSTER" ]] &&
  printf 'Pod loopback response: %s\n' "$PODS_RESPONSE"
```

</details>

The request starts in the writer, reaches nginx over the shared loopback interface and returns the file nginx reads from the shared mount. Look for `Pod loopback response:` followed by your cluster name.

<details>
<summary>Forward a local port and test from your terminal</summary>

```bash
pods_tunnel() (
  local pid line response status=0
  [[ -n ${PODS_NODE:-} && -s $PODS_CONFIG ]] || return 1
  { exec kubectl --kubeconfig "$PODS_CONFIG" --context "kind-$PODS_CLUSTER" \
      -n "$PODS_NS" port-forward --address 127.0.0.1 pod/web-logger :80; } \
      > "$PODS_DIR/forward.log" 2>&1 &
  pid=$!
  trap 'kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null' EXIT
  for ((attempt=0; attempt<100; attempt++)); do
    line=$(grep -m1 '^Forwarding from 127[.]0[.]0[.]1:' "$PODS_DIR/forward.log") && break
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.1
  done
  if [[ ! $line =~ ^Forwarding[[:space:]]from[[:space:]]127[.]0[.]0[.]1:([0-9]+) ]]; then
    cat "$PODS_DIR/forward.log" >&2
    return 1
  fi
  printf '%s\n' "$line"
  response=$(curl --noproxy '*' --fail --silent --show-error --max-time 5 \
    "http://127.0.0.1:${BASH_REMATCH[1]}/index.html") || return 1
  if [[ $response != "$PODS_CLUSTER" ]]; then
    printf 'Unexpected response from the forwarded port.\n' >&2
    return 1
  fi
  printf 'Forwarded response: %s\n' "$response"
  kill "$pid" || return 1
  wait "$pid" 2>/dev/null || status=$?
  [[ $status == 0 || $status == 143 ]] || return 1
  trap - EXIT
  printf 'Port-forward stopped.\n'
)
pods_tunnel
```

</details>

Read the local port on the `Forwarding from 127.0.0.1:` line. Compare the `Forwarded response:` value with your cluster name and check for `Port-forward stopped.` The tunnel checks this Pod from your terminal. It does not go through a Service.

<details>
<summary>If the page is still unavailable</summary>

**Lesson advice.** Check the Pod's readiness and Events. If the file exists but the loopback request fails, check whether nginx is listening and mounting the intended directory. If loopback succeeded but forwarding failed, check the forward log for a bind or connection error before retrying. The block uses a Bash exit trap to stop the process it started.

</details>

### Task 3. Diagnose a memory-limit restart

Run a separate BusyBox container with a `50Mi` memory limit. Its command doubles a string a fixed number of times, up to 128 MiB of string data if it could finish. Use this test only in the disposable cluster. Predict which status field will preserve the reason after the container restarts. Explain what you would check if the Pod were still waiting to pull the image.

<details>
<summary>Hint for distinguishing a restart from a startup failure</summary>

**Lesson advice.** Compare current container state with its last terminated state. A restart count tells you another attempt happened. The retained termination reason tells you whether Kubernetes recorded an OOM kill.

</details>

<details>
<summary>Run the test and read the container's last state</summary>

```bash
cat > "$PODS_DIR/memory.yaml" <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: memory-check
spec:
  restartPolicy: OnFailure
  containers:
    - name: memory-check
      image: $PODS_BUSYBOX
      command: ["awk", 'BEGIN { x = "x"; for (i = 0; i < 27; i++) x = x x; print length(x) }']
      resources:
        requests:
          memory: 16Mi
        limits:
          memory: 50Mi
YAML
podctl -n "$PODS_NS" apply -f "$PODS_DIR/memory.yaml"
podctl -n "$PODS_NS" wait --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled \
  pod/memory-check --timeout=90s
podctl -n "$PODS_NS" describe pod memory-check
podctl -n "$PODS_NS" get pod memory-check -o jsonpath='{.status.qosClass}{"\n"}'
```

</details>

Inside the `memory-check` container section, look for `Last State` with `Reason: OOMKilled` and `Exit Code: 137`. The requested memory affects placement, and the test's allocation attempts exceed the container's limit. The final command should print `Burstable`. This container requests less memory than its limit and does not specify CPU resources.

<details>
<summary>If the wait times out</summary>

**Lesson advice.** Use the describe command from the solution. A scheduling problem or an image pull error means the program did not run. If it did run, read the termination reason and exit code before drawing a conclusion. A nonzero exit alone proves less than the recorded `OOMKilled` reason.

</details>

### Task 4. Distinguish a worker failure from the memory test

The worker's last attempt failed. Start this unfamiliar worker fixture and compare its retained state and previous log with the memory test. What should the team check before changing any resource settings?

<details>
<summary>Start the worker fixture</summary>

```bash
podctl -n "$PODS_NS" run queue-worker --image="$PODS_BUSYBOX" --restart=Always \
  --command -- /bin/sh -c 'cat /config/worker-queue'
podctl -n "$PODS_NS" wait --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=Error \
  pod/queue-worker --timeout=90s
```

</details>

<details>
<summary>Hint for narrowing the failure</summary>

**Lesson advice.** Use the last terminated state to see if this matches the memory failure. Read the previous output from the worker process and ask what it was trying to access.

</details>

<details>
<summary>Inspect the worker and identify the failed step</summary>

```bash
podctl -n "$PODS_NS" describe pod queue-worker
podctl -n "$PODS_NS" logs queue-worker --previous
```

**Lesson advice.** Read the last termination reason and exit code. Check the previous log for `/config/worker-queue`, then trace how the container should get that file. If the image pull failed, inspect the Events first.

</details>

### Cleanup

Use the same Docker context and terminal. Cleanup compares the live Docker daemon and node with the IDs recorded at setup. It deletes the namespace only if its UID matches what Task 1 recorded, then checks that the namespace and cluster are absent. If the identity checks fail, keep the terminal and workspace for diagnosis.

```bash
pods_cleanup() {
  local daemon clusters node uid file
  [[ ${PODS_DIR:-} =~ ^.*/pods-lab[.][a-zA-Z0-9]{8}$ && -n ${PODS_CLUSTER:-} ]] || return 1
  if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != "$PODS_DAEMON" ]]; then
    printf 'Docker daemon changed. Use the daemon from setup.\n' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$PODS_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$PODS_CLUSTER-control-plane") || return 1
    [[ -n $PODS_NODE && $node == "$PODS_NODE" ]] || {
      printf 'The lab node could not be verified.\n' >&2
      return 1
    }
    uid=$(podctl get namespace "$PODS_NS" --ignore-not-found -o jsonpath='{.metadata.uid}') || return 1
    if [[ -n $uid ]]; then
      [[ $uid == "$PODS_NS_UID" ]] || {
        printf 'Namespace UID changed. Stop cleanup.\n' >&2
        return 1
      }
      podctl delete namespace "$PODS_NS" --wait=true --timeout=120s || return 1
      uid=$(podctl get namespace "$PODS_NS" --ignore-not-found -o jsonpath='{.metadata.uid}') || return 1
      [[ -z $uid ]] || return 1
    fi
    printf 'Practice namespace absent.\n'
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$PODS_CLUSTER" \
      --kubeconfig "$PODS_CONFIG" || return 1
    clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
    if grep -Fxq -- "$PODS_CLUSTER" <<<"$clusters"; then return 1; fi
  fi
  printf 'Lab cluster absent.\n'
  for file in "$PODS_CONFIG" "$PODS_CONFIG.lock" "$PODS_DIR/web.yaml" "$PODS_DIR/memory.yaml" "$PODS_DIR/forward.log"; do
    if [[ -e $file ]]; then rm -- "$file" || return 1; fi
  done
  rmdir -- "$PODS_DIR" && printf 'Private workspace removed.\n'
}
pods_cleanup
```

Check for `Practice namespace absent.`, `Lab cluster absent.` and `Private workspace removed.` before you close the dedicated terminal.

### Transfer check. Explain a blank page after replacement

Apply the shared-storage check from Task 2 to Pod replacement.

The next day a Deployment runs the same web Pod template. A web container restart leaves the generated page available after recovery. After a node loss, the Deployment's replacement Pod serves no generated page until someone writes the file again. What changed at the storage boundary? What would you compare on the two Pods?

<details>
<summary>Compare the two recovery events</summary>

The original Pod kept its `emptyDir` across a container restart. The replacement Pod has a fresh volume. **Lesson advice.** Compare the Pod UIDs and container restart counts. If the page can be regenerated, use a helper that writes it on each new Pod. If the file needs to survive Pod replacement, use storage with an independent lifecycle.

</details>

### Success criteria

- [ ] Create a declarative Pod with two containers that mount one `emptyDir`.
- [ ] Explain the initial readiness result, create the page and verify the same response from Pod loopback and the workstation tunnel.
- [ ] Find the retained `OOMKilled` reason and exit code in the container's last state and relate the result to the configured memory limit.
- [ ] Use the worker's previous log to distinguish its missing file from the earlier memory-limit failure.
- [ ] Confirm the practice namespace, kind cluster and private workspace are gone.

## Sources

- [Pods and their shared resources](https://kubernetes.io/docs/concepts/workloads/pods/)
- [Pod phases and container states](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Liveness, readiness and startup probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/)
- [Resource requests and limits](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) and [node-pressure eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)
- [Sidecar containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) and [volumes](https://kubernetes.io/docs/concepts/storage/volumes/)
- [Diagnosing running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) and [the kubectl port-forward reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_port-forward/)
- [kind node image release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and the [Kubernetes version skew policy](https://kubernetes.io/releases/version-skew-policy/)

## Next Module
Continue with [Module 1.4: Deployments](../module-1.4-deployments/) to see how a controller maintains replicas and rolls out Pod template changes.
