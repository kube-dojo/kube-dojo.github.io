# Coverage tables: Cloud Native 101

Part of the [coverage review](../coverage-review-2026-12.md), which explains the ratings. "Practised in" lists every place that asks the learner for the idea: a unit question, the lesson quiz, a prediction in the text, or the lab. The last column names the unit that is missing, or the present unit that needs one more question. An outcome row lists every unit whose question practises part of it.

## Module 1.1: What Are Containers?

Pack `cloud-native-101-module-1.1`: 6 units, none missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Debug environment drift by comparing code, dependencies, configuration and host** | unit 1 | **partly practised** | |
| When the same code fails on another host for a missing library, add the library to the image build, not to the server. | quiz 1 | **question missing** | unit 1 |
| Settings supplied when a container is created decide what it receives; rebuilding the same image does not change them. | unit 1; prediction | practised |  |
| Before blaming dependencies, check that both machines run the same application revision. | nothing | leave in the lesson |  |
| **O2. Compare containers with VMs and choose one for kernel requirements** | unit 2 | **practised** | |
| A Linux container uses the host’s kernel, so a workload needing a kernel the host lacks needs a VM. | unit 2; quiz 2 | practised |  |
| An image also has to match the host’s CPU architecture. | nothing | leave in the lesson |  |
| **O3. Diagnose a process, port, resource or filesystem symptom by naming its boundary** | unit 3, 4, 6 | **partly practised** | |
| The first process in a container has PID 1 there and another PID in the enclosing namespace. | unit 3; prediction; lab | practised |  |
| Two containers can both listen on the same port because each has its own network namespace, not because of resource limits. | prediction | **question missing** | unit 3 |
| Publishing a port makes Docker forward traffic from a host port to a port inside the container. | nothing | leave in the lesson |  |
| A mount namespace lets a container have its own set of mounts. | nothing | leave in the lesson |  |
| A service that stays up but slows under load points to its CPU limit and throttling. | unit 4; quiz 3 | practised |  |
| Memory that climbs before the service stops points to a process killed at the memory limit. | nothing | **question missing** | unit 4 |
| Removing a container discards its writable layer; a replacement from the same image starts without those files. | unit 6; quiz 5; prediction; lab | practised |  |
| A file written in one container changes neither the image nor another container from that image. | nothing | **question missing** | unit 6 |
| **O4. Evaluate an image reference for repeatable deployment** | unit 5 | **practised** | |
| In an image reference, the registry comes first, then the repository, then the tag after the colon. | prediction | leave in the lesson |  |
| A tag can move to other content; pull by the digest recorded at test time for a repeatable rollback. | unit 5; quiz 4; lab | practised |  |
| **O5. Design storage for files that must survive container replacement** | unit 6 | **practised** | |
| Put program files in the image, rebuildable data in the writable layer and irreplaceable files in a named volume. | unit 6; quiz 5; lab | practised |  |
| The volume must be mounted at the path where the application really writes, or files still land in the writable layer. | unit 6; quiz 5; lab | practised |  |
| Prove a storage plan by reading the same file before and after replacing the container. | lab | better in the lab |  |
| A volume survives container replacement but is not a backup; plan backups separately. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Docker can reuse image layers that are already available locally. | nothing | leave in the lesson |  |
| OCI specifies the image format and how a runtime starts an isolated process. | nothing | leave in the lesson |  |
| Confirm the Docker context and the Server section before running lab commands. | lab | better in the lab |  |
| Create, start, exec into, stop and remove a container by its recorded ID, then confirm it is gone. | lab | better in the lab |  |

## Module 1.2: Docker Fundamentals

Pack `cloud-native-101-module-1.2`: 6 units, 3 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Build an image and explain inputs, instruction order and base image** | unit 1 | **partly practised** | |
| `RUN` executes during the build; `CMD` only sets the default command that runs when a container starts. | nothing | **unit missing** | `build-or-start` |
| The final dot of `docker build` picks the context: name the files to copy and exclude the rest with `.dockerignore`. | lab | **unit missing** | `build-context` |
| A changed input file makes its step and every later step run again; unchanged earlier steps come from the cache. | unit 1; quiz 1; lab | practised |  |
| Copy the dependency file and install before copying the source, so that an app edit reuses the installation. | prediction | **question missing** | unit 1 |
| Read a plain-progress build log to see which copy step was a cache hit. | lab | better in the lab |  |
| A tag can move to another image; record the digest of the tested base and update it on purpose. | lab | leave in the lesson |  |
| **O2. Run a container with a published port and setting; keep a file with a volume** | unit 3, 5 | **partly practised** | |
| `EXPOSE` only documents the container port; the host cannot reach the app until `-p` publishes it. | lab | **unit missing** | `build-or-start` |
| `docker run` creates and starts; `docker create` gives the ID before the container starts. | lab | leave in the lesson |  |
| In `-p host:container` you request the first port, and Docker forwards to the second, where the app listens. | unit 3; prediction; lab | practised |  |
| When a host request fails, check the published port with `docker port` before changing the app. | prediction; lab | **question missing** | unit 3 |
| The same image can start with a different setting: pass it with `-e` to a new container and keep the image. | lab | better in the lab |  |
| Stop and restart keeps a container’s written files; removing the container deletes them. | unit 5; quiz 2 | practised |  |
| Mount the same volume in the replacement to read files the first container wrote. | quiz 2; lab | better in the lab |  |
| A bind mount connects a path from the Docker host instead of a Docker-managed volume. | nothing | leave in the lesson |  |
| **O3. Diagnose an exited container with logs and inspection, then check the replacement** | unit 4 | **partly practised** | |
| For an exited container read `docker logs`; `docker exec` and `docker top` need a running one. | unit 4; quiz 3; lab | practised |  |
| Logs hold what the process wrote; `docker inspect` holds the state and settings Docker recorded, even after exit. | quiz 3; lab | **question missing** | unit 4 |
| On a running replacement, check its processes with `docker top` and its files with `docker exec`. | lab | better in the lab |  |
| **O4. Check which user the app runs as and choose a compatible base image** | unit 2 | **partly practised** | |
| Choose a base by testing the app and its dependencies on each candidate first, and only then comparing finished sizes. | quiz 5 | **unit missing** | `choose-base-image` |
| A non-root app that cannot save needs write access to the target directory, not a switch to root. | unit 2; quiz 4 | practised |  |
| The Dockerfile `USER` line sets the user the app runs as; `id -u` in the container confirms it. | lab | better in the lab |  |
| **O5. Run cooperating services with Compose and recognise when an orchestrator is needed** | unit 6 | **practised** | |
| In a Compose project a service calls another by service name and container port; the host uses the published port. | unit 6; lab | practised |  |
| Replicas across several machines with recovery from a machine failure call for Kubernetes, not Compose. | unit 6; quiz 6 | practised |  |
| In Kubernetes the image goes in the Pod template, and a Service maps its `port` to the app’s `targetPort`. | quiz 6 | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| A file deleted in a later layer still takes space; a multi-stage build leaves build tools out of the final image. | nothing | leave in the lesson |  |
| The client’s Docker context decides which machine a command changes, so check its endpoint first. | lab | better in the lab |  |

## Module 1.3: What Is Kubernetes?

Pack `cloud-native-101-module-1.3`: 6 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Decide when a workload needs orchestration** | unit 6 | **partly practised** | |
| Name the tolerable failure first: a workload that can wait for an operator may need only a VM or managed service. | unit 6 | practised |  |
| Docker restart policies restart a container on its own host and never move it to another machine. | unit 6 | practised |  |
| A team that needs replacement across hosts but has no operators compares managed Kubernetes with a managed application service. | quiz 4 | **question missing** | unit 6 |
| **O2. Use API access, node assignment and Pod status to find the part to inspect** | unit 1 | **partly practised** | |
| A new Pod without a node waits for the scheduler; if the scheduler is down it stays Pending and unassigned. | unit 1; prediction | practised |  |
| Reading an existing Pod needs only the API server, not the scheduler and not a login to its node. | prediction; lab | **question missing** | unit 1 |
| If `kubectl` cannot connect while the app still answers, check the API connection and kubeconfig, not the workload. | quiz 1 | **unit missing** | `api-path-or-app-path` |
| Pending without a node: read scheduling events for an unmet resource request or placement constraint. | lab | **unit missing** | `read-a-pending-pod` |
| Pending with a node: scheduling is done, so look at the image pull, container state and events. | lab | **unit missing** | `read-a-pending-pod` |
| When a Service does not reach its Pods, compare its selector with the Pod labels, then check readiness. | lab | **unit missing** | `service-reaches-pods` |
| Read nodes, system Pods and namespaces, and find the Node and State fields in `describe` output. | lab | better in the lab |  |
| **O3. Predict the effect of a crash, Pod deletion, node loss, scaling or update** | unit 2, 3, 4 | **partly practised** | |
| When a container crashes, the kubelet restarts it in the same Pod on the same node, if the restart policy allows. | quiz 5 | **question missing** | unit 2 |
| A container that keeps failing is restarted after longer and longer delays. | nothing | leave in the lesson |  |
| Deleting a Pod a ReplicaSet manages brings a new one with another name; a deleted standalone Pod stays gone. | unit 2; prediction; lab | practised |  |
| After node loss and eviction, the ReplicaSet creates replacements and the scheduler places them on nodes with room. | unit 3 | practised |  |
| If the remaining nodes are full, replacement Pods exist but stay Pending, so recovery is incomplete. | quiz 2 | **question missing** | unit 3 |
| Pods on an unreachable node are not replaced at once; they can stay assigned to it until eviction. | nothing | **question missing** | unit 3 |
| Raising the replica count adds Pods and keeps the existing ones; changing the Pod template replaces them. | quiz 5 | **unit missing** | `scale-or-roll-out` |
| An accepted update with running containers is not a finished release; check rollout status and readiness. | unit 4; quiz 3 | practised |  |
| A Service keeps one address while Pods come and go, so clients use its name, not a Pod’s IP. | lab | **unit missing** | `service-reaches-pods` |
| **O4. Compare self-managed and managed control plane responsibilities** | unit 5 | **partly practised** | |
| With managed Kubernetes the provider runs the control plane; ask who handles upgrades, backups and outages in that mode. | unit 5; quiz 4 | practised |  |
| Workloads and access stay with your team even when managed; self-managing adds upgrades, cluster-data backups and recovery. | quiz 4 | **question missing** | unit 5 |
| **Serves no stated outcome** | | | |
| Containers in one Pod share its IP address and ports, and the whole Pod runs on one node. | nothing | leave in the lesson |  |
| A single-machine cluster loses its control plane together with the workload, so nothing is replaced. | nothing | leave in the lesson |  |
| Particular local, managed and bootstrap tools and their versions. | nothing | leave in the lesson |  |

## Module 1.4: The Cloud Native Ecosystem

Pack `cloud-native-101-module-1.4`: 6 units, 5 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Find a project in the CNCF Landscape and check its maturity** | unit 1 | **partly practised** | |
| The Landscape groups tools by purpose; a project’s maturity is the status on its own CNCF entry. | unit 1; lab | practised |  |
| Absence from the main project directory proves nothing; check the Sandbox and Archived lists too. | unit 1; lab | practised |  |
| Sandbox is experimental, Incubating is maturing, Graduated has production evidence, and Archived is no longer supported or recommended. | prediction; lab | **question missing** | unit 1 |
| **O2. Match networking, delivery, observability, security and storage problems to capabilities** | unit 2, 3, 4, 6 | **partly practised** | |
| Use a chart when a dependency ships one; use a Kustomize base with overlays for your own manifests across environments. | lab | **unit missing** | `helm-or-kustomize` |
| By default Argo CD reports a change made only in the cluster but does not sync over it; self-healing changes that. | unit 2; quiz 2 | practised |  |
| When a live edit vanishes, check self-healing, sync history, CI runs and Git before naming the writer. | quiz 2 | **question missing** | unit 2 |
| A mesh adds traffic rules or encryption; if two Pods cannot connect at all, check the Service and Pod network first. | lab | **unit missing** | `mesh-or-pod-network` |
| A request-duration metric shows when slowness became common; a trace shows only one request. | unit 3; quiz 1 | practised |  |
| A log gives the reported error; a trace tells which service took the most time in one request. | nothing | **question missing** | unit 3 |
| Scan the built image for known vulnerabilities, reject prohibited settings at admission, and watch running workloads with runtime detection. | unit 4; quiz 3; lab | practised |  |
| A NetworkPolicy works only if the network plugin enforces it; prove it with one allowed and one denied connection. | unit 6; lab | practised |  |
| A PersistentVolume provides storage to workloads through a claim. | nothing | leave in the lesson |  |
| **O3. Evaluate maturity, compatibility, ownership and portability before adoption** | unit 1, 6 | **partly practised** | |
| For a production control, pilot the graduated candidate and keep the sandbox one off the production path. | prediction | **unit missing** | `adopt-a-project` |
| Before adopting a project, check compatibility with your Kubernetes version, upgrade and rollback instructions, and who will operate it. | lab | **unit missing** | `adopt-a-project` |
| Vendor neutrality asks who makes the project’s decisions; portability asks which APIs, files and steps change with the provider. | lab | **unit missing** | `adopt-a-project` |
| **O4. Propose a first stack with a deployment revert and a recovery check** | unit 5 | **partly practised** | |
| Give each workload one deployment path; CI and Argo CD both writing to it overwrite each other. | quiz 2 | **unit missing** | `one-release-path` |
| Undo a bad release by reverting the configuration in Git and checking that the workload returns to the expected state. | lab | **unit missing** | `one-release-path` |
| Show that a failing image scan actually stops the release. | lab | leave in the lesson |  |
| A successful backup job is not proof of recovery; restore it and read an expected record. | unit 5; lab | practised |  |
| If a record is missing after a restore, compare the backup time with when the record was written. | lab | better in the lab |  |
| Keep what the provider already runs and defer a mesh or storage system until a named condition requires it. | lab | **unit missing** | `defer-with-a-trigger` |
| Turn each of the five needs into a problem, a capability and a check the team can run. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| The kubelet talks to a container runtime through the CRI. | nothing | leave in the lesson |  |
| Particular projects, their current status and entry level. | lab | leave in the lesson |  |
| List system Pods in a disposable cluster and name the role of one. | lab | leave in the lesson |  |

## Module 1.5: From Monolith to Microservices

Pack `cloud-native-101-module-1.5`: 6 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Compare modular monolith and services by release, scaling, data ownership and debugging** | unit 1 | **partly practised** | |
| A service is independent when a change that keeps its contract can ship alone, not because it runs as its own process. | unit 1; quiz 1 | practised |  |
| If two services change the same tables, a schema change can force both to release together. | quiz 1 | **question missing** | unit 1 |
| In a modular monolith, a fix inside one module still means releasing the whole application. | lab | **question missing** | unit 1 |
| Adding application copies replicates everything; an extracted service puts new capacity only on the expensive work. | lab | **unit missing** | `split-or-scale` |
| Work that shares one database can slow each other through its CPU, even with separate schemas and no calls between them. | prediction | **unit missing** | `shared-database-load` |
| To follow a request across services, pass a shared trace ID and match each service’s log entries by it. | lab | **unit missing** | `follow-a-request` |
| **O2. Design one extraction with a reason, a data owner and a rollback decision** | unit 2, 3 | **partly practised** | |
| Without a named load or release need, a split only adds network calls, harder debugging and another service to run. | lab | **unit missing** | `split-or-scale` |
| Ask the service that owns the data through its interface; reading its tables ties you to their layout. | unit 2; lab | practised |  |
| When a pilot misses its limit, send new requests back and let accepted jobs finish where they were accepted. | unit 3; lab | practised |  |
| Agree the stop limit before the pilot and compare both paths under the same load. | lab | **question missing** | unit 3 |
| Write a complete extraction review: boundary, owners, two request paths, runtime needs and stop condition. | lab | better in the lab |  |
| **O3. Map six Kubernetes mechanisms to a workload’s operational needs** | unit 5 | **partly practised** | |
| A ready Pod says nothing about one job; ask the application for that job’s status. | nothing | **unit missing** | `work-falls-behind` |
| Use readiness to keep a Pod that is still loading out of regular Service traffic; liveness would restart it. | unit 5; quiz 3; lab | practised |  |
| Use liveness for a container that is stuck and that a restart could fix. | lab | **question missing** | unit 5 |
| Put settings that vary by environment in a ConfigMap and credentials in a Secret. | quiz 3; lab | **unit missing** | `settings-or-credentials` |
| A Deployment runs and gradually updates copies; a Service gives callers a stable name for them. | quiz 3; lab | leave in the lesson |  |
| **O4. Choose waiting or finishing later; distinguish gateway, sidecar and mesh** | unit 2, 4, 6 | **partly practised** | |
| An acceptance response means the job is queued, not finished. | unit 2, 4; quiz 2; lab | practised |  |
| Wait synchronously only when the caller needs the answer for its next step; otherwise hand the work to a queue. | unit 4; lab | practised |  |
| After a timeout the caller does not know whether the request succeeded, so it should say the status is unknown. | unit 4; lab | practised |  |
| Retry with the same job identifier so that the worker can recognise a duplicate. | lab | **unit missing** | `safe-retry` |
| A growing queue with uploads still accepted means the workers are falling behind. | quiz 2 | **unit missing** | `work-falls-behind` |
| Put a helper that needs a Pod’s local files in a sidecar, and count one per replica. | unit 6; prediction | practised |  |
| A gateway handles client requests at the entry; a mesh applies policy to traffic between services. | quiz 4 | **question missing** | unit 6 |
| A mesh takes configuration work, and in Istio the proxy’s certificates help diagnose a failed encrypted connection. | quiz 4 | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| A C# interface is one way for modules in the same application to call each other. | nothing | leave in the lesson |  |
