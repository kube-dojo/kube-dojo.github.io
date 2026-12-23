# Coverage tables: Philosophy & Design

Part of the [coverage review](../coverage-review-2026-12.md), which explains the ratings. "Practised in" lists every place that asks the learner for the idea: a unit question, the lesson quiz, a prediction in the text, or the lab. The last column names the unit that is missing, or the present unit that needs one more question. An outcome row lists every unit whose question practises part of it.

## Module 1.1: Kubernetes Origins and Orchestration Tradeoffs

Pack `philosophy-design-module-1.1`: 4 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Compare Kubernetes with Swarm, Mesos plus Marathon and Nomad on concrete tradeoffs** | unit 4 | **partly practised** | |
| Swarm mode also restores missing replicas, so replica recovery alone cannot decide between it and Kubernetes; compare another requirement. | quiz 3; lab | **unit missing** | `find-the-deciding-requirement` |
| Mesos offered resources and a framework such as Marathon chose the tasks; Mesos is retired, so ask who would support it. | quiz 6; lab | leave in the lesson |  |
| Nomad's Java driver runs a JAR with Java on the client; Kubernetes needs an image that someone rebuilds for Java updates. | unit 4; quiz 8; lab | practised |  |
| **O2. Evaluate technology claims with evidence on declarative operation, extension, governance and managed offerings** | unit 1, 2 | **partly practised** | |
| Declarative operation gives a target; after two Pods are deleted, controllers create replacements up to the declared count. | unit 1; prediction; lab | practised |  |
| CNCF hosts and supports the project, while the project's own steering committee and interest groups make its decisions. | lab | leave in the lesson |  |
| In a managed service the provider runs the control plane; the team still deploys and operates its own workloads. | lab | **unit missing** | `who-owns-what-when-managed` |
| A CRD only adds a type that the API stores; a controller must watch the objects and do the work. | unit 2; quiz 7; lab | practised |  |
| Before adopting an extension, check its objects, controller, permissions, upgrades and how failures would show. | quiz 7 | leave in the lesson |  |
| A source proves only what it measured or reported: a benchmark its test, a case study its own team, an announcement availability. | quiz 2, 5; prediction; lab | **unit missing** | `what-a-source-proves` |
| **O3. Diagnose the operating risks of manual or proprietary orchestration** | no unit | **no unit question** | |
| A script that restarts failed processes does not place work on another machine when the whole host disappears. | quiz 1; lab | **unit missing** | `restart-script-gap` |
| A container image settles packaging only; placement, recovery and release coordination remain open. | quiz 1; lab | **unit missing** | `restart-script-gap` |
| Two people working from separate notes can start different versions; one shared record of version and count prevents it. | prediction; lab | leave in the lesson |  |
| Starting a replacement and getting traffic to it are separate tasks: a ReplicaSet keeps the count, a Service gives the stable endpoint. | lab | leave in the lesson |  |
| When no node fits, the ReplicaSet has done its work and the count stands; the scheduling constraint needs attention. | quiz 4; prediction | **question missing** | unit 1 |
| Reapplying a maintained manifest that still records the old count can undo a live change; compare both and record the agreed value. | lab | leave in the lesson |  |
| Desired count, live status and the maintained manifest answer different questions: target, current state and what the team meant. | lab | leave in the lesson |  |
| **O4. Design a short argument for when Kubernetes fits and when something simpler does** | unit 3 | **partly practised** | |
| Whether the service may wait for manual host recovery decides between Compose on one server and a multi-host orchestrator. | unit 3; quiz 9; lab | practised |  |
| A missing hard requirement stops a choice; a preference is only weighed in the comparison. | lab | **unit missing** | `find-the-deciding-requirement` |
| Write a recommendation that separates source evidence from inference and names a finding that would change it. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| The API server exposes the API, etcd stores data, controllers act, the scheduler picks a node and the kubelet runs containers. | lab | leave in the lesson |  |
| Kubernetes grew from Google's experience with Borg and Omega, which shaped Pods and labels. | nothing | leave in the lesson |  |
| The Horizontal Pod Autoscaler extends behaviour on existing types without adding a new one. | nothing | leave in the lesson |  |
| Dates of project launches, managed service releases and foundation milestones. | prediction | leave in the lesson |  |

## Module 1.2: Declarative vs Imperative - The Philosophy

Pack `philosophy-design-module-1.2`: 4 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Compare imperative and declarative approaches on workload examples** | unit 1 | **partly practised** | |
| The ReplicaSet controller replaces a lost Pod the same way whether commands or a manifest created the Deployment. | unit 1; prediction; lab | practised |  |
| A reviewed manifest keeps the intended count for a rebuild and explains the change; an unrecorded command leaves neither. | quiz 4; lab | **question missing** | unit 1 |
| A Deployment manifest needs replicas, a selector and template labels that match it. | lab | leave in the lesson |  |
| **O2. Predict reconciliation after drift, deletion or failure** | unit 1, 2, 3 | **partly practised** | |
| Losing Pods leaves the desired count unchanged; the ReplicaSet creates new Pods with new UIDs, without another apply. | unit 2; quiz 1; prediction; lab | practised |  |
| A replacement that exists is not yet recovery: it can stay unscheduled or unready. | quiz 1; prediction; lab | **question missing** | unit 2 |
| When only the container exits, the kubelet restarts it in the same Pod; the ReplicaSet acts when the Pod is lost. | nothing | leave in the lesson |  |
| Workload controllers follow the API's desired state, not Git; only a configured GitOps controller moves the API back toward the repository. | unit 1 | practised |  |
| Applying the same file again updates the same object; it does not create a second one. | quiz 3; lab | **unit missing** | `identity-decides-the-target` |
| **O3. Design a workflow from one-off commands to reviewed manifests** | unit 3 | **partly practised** | |
| Applying a file that still declares the old count reverses a live scale; put a lasting count in the reviewed file first. | unit 3; quiz 2; lab | practised |  |
| Turn a one-off command into a release change: generate a draft without submitting, review, commit, apply, then check status. | lab | **unit missing** | `command-to-reviewed-change` |
| A Git revert reverses a recorded change but does not by itself prove a safe production rollback. | nothing | leave in the lesson |  |
| **O4. Diagnose outages from imperative thinking, drift and several sources of truth** | unit 4 | **partly practised** | |
| An accepted apply is not a healthy workload: compare desired with available replicas, then try an application request. | quiz 3; lab | **unit missing** | `file-spec-status` |
| The file, the API's desired state and the observed state are three values that can differ; compare all before correcting. | lab | **unit missing** | `file-spec-status` |
| Changing an object's name in the file and applying creates a new object and leaves the old one in place. | quiz 6 | **unit missing** | `identity-decides-the-target` |
| `kubectl diff` previews what the next apply would change; exit status 1 means a difference, not a failure. | lab | better in the lab |  |
| A server-side apply conflict means another manager owns the field; the live value is unchanged, so agree on one owner before forcing. | quiz 7; lab | **unit missing** | `field-owner-conflict` |
| When a replacement repeats a failure, follow owner references to the Deployment and correct its template, not the Pod or container. | unit 4; quiz 5; lab | practised |  |
| The same gap in available replicas has several causes; Pod events, waiting reason or readiness tell which one. | lab | leave in the lesson |  |
| A Service without ready endpoints points to the selector, Pod labels or readiness, not to recreating the Service. | nothing | leave in the lesson |  |
| Updating a ConfigMap or Secret does not refresh an environment variable in a running container. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| The thermostat separates target, measurement and action. | nothing | leave in the lesson |  |
| Minimum ready seconds can make ready exceed available, and two managers can share one field. | nothing | leave in the lesson |  |

## Module 1.3: Plan Study Scope by Goal

Pack `philosophy-design-module-1.3`: 4 units, 2 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Evaluate study materials by separating exam scope from specialization** | unit 1 | **partly practised** | |
| A title or shared tool name does not show the task, so the match stays uncertain until you inspect the exercise. | unit 1; quiz 1; lab | practised |  |
| Sort an activity: practises a named objective, helps explain a named task, or serves another goal; the goal decides, not the resource. | prediction; lab | **unit missing** | `three-way-sort` |
| **O2. Compare a resource's task and depth with exam objectives** | unit 1, 2 | **partly practised** | |
| A tool named in an objective is in scope only for the task and depth named: understanding CNI is not writing a plugin. | quiz 1; lab | **unit missing** | `three-way-sort` |
| The objective's action word sets the evidence: implement needs a check under a stated failure, understand needs an explanation. | unit 2; quiz 2; lab | practised |  |
| **O3. Design a time-boxed plan that protects core practice** | unit 3, 4 | **practised** | |
| A practice block is done when the expected change in behaviour shows, not when the steps were run or explained. | unit 3; lab | practised |  |
| Fill a small calendar with named activities, each with a question and a check, instead of 'study networking'. | lab | better in the lab |  |
| **O4. Diagnose scope creep** | unit 4 | **partly practised** | |
| Watching a talk in a drill's block does not complete the drill: record the practice as an open gap and reschedule it. | quiz 3; lab | **unit missing** | `substitute-is-not-practice` |
| **O5. Apply a written boundary to the calendar** | unit 4 | **practised** | |
| When work takes a block, exam practice moves to the next block with its evidence; the optional activity leaves the calendar. | unit 4; prediction; lab | practised |  |
| A written boundary names the displaced activity, the reason and the condition for coming back to it. | prediction; lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| Current exam versions and the objectives selected for CKA, CKAD and CKS. | lab | leave in the lesson |  |
| `kubectl version --client`, `get` and `auth can-i` answer different questions: client, objects, permission. | nothing | leave in the lesson |  |

## Module 1.4: Dead Ends - Technologies We Skip

Pack `philosophy-dead-ends`: 4 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Evaluate technologies on lifecycle records, maintenance, integrations and operating needs** | unit 1, 2, 4 | **partly practised** | |
| One name can cover two products with different status: find out whether it is Classic Swarm or Engine swarm mode first. | unit 1; lab | practised |  |
| A successful start, demo or file conversion does not prove host-loss recovery, data restore or updates; requirements and tests decide. | unit 4; quiz 1, 7; prediction; lab | practised |  |
| Support for a platform does not cover its integrations: ask who maintains each required one and what happens if they stop. | quiz 5; lab | **unit missing** | `integration-support` |
| Which evidence to collect for orchestration, runtime, images, configuration, mesh, monitoring and logging. | nothing | leave in the lesson |  |
| **O2. Tell formal retirement from a deployment that does not meet requirements** | unit 2, 4 | **partly practised** | |
| A project retirement record dates the end of the project; it does not say whether one team's installation is supported. | unit 2; quiz 2; lab | practised |  |
| A retired project and a supported tool that fails your requirement are different problems with different evidence: a status record or a test. | lab | **unit missing** | `retired-or-unfit` |
| **O3. Compare Docker image building with Kubernetes runtime integration around dockershim removal** | unit 3 | **partly practised** | |
| Kubernetes 1.24 removed built-in dockershim, not Dockerfiles or image building. | unit 3; quiz 3; lab | practised |  |
| Docker Engine can still be a node runtime through the external cri-dockerd adapter; the kubelet reaches every runtime through CRI. | unit 3; quiz 3; prediction; lab | practised |  |
| Before a runtime change, look for logging, monitoring, scripts or workloads that depend on the Docker Engine API. | quiz 3; lab | **unit missing** | `runtime-switch-dependencies` |
| **O4. Design a modernization plan that justifies keeping or replacing tools** | unit 4 | **partly practised** | |
| Two tools on one workload conflict only when they assert different values for the same field; give that field one owner. | quiz 4; lab | **unit missing** | `one-owner-per-field` (same idea as in another lesson of this track) |
| Server-Side Apply reports conflicts for apply requests; other write methods can overwrite the value without one. | quiz 4; lab | **unit missing** | `one-owner-per-field` (same idea as in another lesson of this track) |
| A migration proposal must name the unmet requirement, its evidence, an owner and a deciding test; until then keep the choice open. | quiz 6; lab | **unit missing** | `migration-names-a-gap` |
| A managed control plane does not take over all operating work; the agreement decides who does what. | nothing | leave in the lesson |  |
| Write the risk memo and component decision map: source, scope and missing evidence for each claim. | lab | better in the lab |  |
| An RBAC or NetworkPolicy manifest does not prove enforcement, and logs kept on a host can vanish with it. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| How Mesos offers resources to frameworks such as Marathon, and how Cloud Foundry deploys with `cf push` and Diego. | nothing | leave in the lesson |  |
| Dates of the CRI, dockershim and Mesos milestones and the current CRI version requirement. | nothing | leave in the lesson |  |
