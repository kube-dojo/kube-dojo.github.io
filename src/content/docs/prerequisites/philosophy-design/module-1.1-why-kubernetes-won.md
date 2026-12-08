---
title: "Module 1.1: Kubernetes Origins and Orchestration Tradeoffs"
slug: prerequisites/philosophy-design/module-1.1-why-kubernetes-won
sidebar:
  order: 2
revision_pending: false
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 60–80 minutes (reading, quiz, and written comparison)
>
> **Prerequisites**: [Cloud Native 101](/prerequisites/cloud-native-101/) and [Kubernetes Basics](/prerequisites/kubernetes-basics/)
>
> **Practice setup**: A place to take notes and access to the linked sources.

---

## Learning Outcomes

After this module, you will be able to:

- **Compare** Kubernetes with Docker Swarm, Apache Mesos plus Marathon, and HashiCorp Nomad using concrete technical and ecosystem tradeoffs.
- **Evaluate** infrastructure technology claims using evidence about declarative operation, extensibility, project governance, and managed provider offerings.
- **Diagnose** the operating risks of manually managed or proprietary orchestration as workloads, teams, and failure modes scale.
- **Design** a short adoption argument that explains when Kubernetes is the right platform choice and when a simpler alternative is more appropriate.

---

## Why This Module Matters

**Hypothetical scenario:** On launch morning, a web service runs three copies across a fleet of Linux servers. One server stops responding. The on-call developer must find spare capacity, start a replacement and restore traffic while another teammate prepares the next release. What record tells both people which version should run and how many copies the service needs?

---

## From packaging to operation

A container [image packages application files and dependencies](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-an-image/). In the launch scenario, the team already has the image. Its open questions are where to run it, what to do when a host fails, and how to coordinate changes.

**Placement.** Scheduling means choosing where work runs. A replacement needs a host that can meet its requirements. For example, the [Kubernetes scheduler](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/) filters candidate nodes against the Pod's requirements before scoring the ones that fit.

**Recovery.** In the scenario, starting a replacement and getting traffic back to it are two separate tasks. In Kubernetes, a [ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/) maintains a target Pod count. A [Service](https://kubernetes.io/docs/concepts/services-networking/service/) can make a changing set of Pods available through a stable endpoint.

**Coordination.** During a release, the on-call developer and the teammate need the same target version and replica count. A [Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) records the Pod template and desired replica count so that the controllers have a shared target.

**Pause and predict:** if you had to update one hundred running containers by hand with zero downtime, which part would fail first: choosing hosts, routing traffic, rolling back a bad version, or proving afterward what actually happened? Write down your first failure and why it matters.

<details>
<summary>Check the rollout coordination problem</summary>

**Lesson advice.** One answer is rollout coordination. Suppose two people updating containers by hand follow separate notes that name different versions. They could start different versions after the same failure. Ask what shared record would tell them which version to start. When the team manages the service with a Kubernetes Deployment, check the container image in the shared manifest's Pod template. You can also identify another failure point and explain what information would help the team act.

</details>

These are examples of work an orchestrator can coordinate. The projects below give teams different ways to submit work, place it on machines and keep track of it as conditions change.

---

## The contenders and their tradeoffs

**Docker Swarm mode.** Docker Engine includes [Swarm mode](https://docs.docker.com/engine/swarm/). Teams declare services with a replica count. Swarm replaces failed replicas and connects services across hosts. Docker builds this orchestration layer on [SwarmKit](https://docs.docker.com/engine/swarm/key-concepts/), whose source carries an [Apache 2.0 license](https://raw.githubusercontent.com/moby/swarmkit/074508be6b394a83397ac7896054a481c5b663ba/LICENSE).

Docker's [Classic Swarm README](https://raw.githubusercontent.com/docker-archive/classicswarm/3cc018dc2cd0af0880330bd75bd351bbf54fde9c/README.md) dates that earlier, separate project to 2014. The comparison here uses Swarm mode in Docker Engine.

**Apache Mesos with Marathon.** In the [Mesos architecture](https://mesos.apache.org/documentation/architecture/), the Mesos master offered resources to framework schedulers, and each framework chose which tasks to run on the resources it accepted. [Marathon](https://raw.githubusercontent.com/d2iq-archive/marathon/90619da70d79a2ecf19368a21c6a695ea981bd74/README.md) provided a REST API to start, stop and scale applications. [Chronos](https://raw.githubusercontent.com/mesos/chronos/c1348ddfd80eb8f888418805005066c230fc6ad2/README.md) ran on Mesos and could schedule jobs to run after other jobs completed. [Apache retired Mesos in August 2025](https://www.apache.org/foundation/board/minutes/2025/board_minutes_2025_08_20.html), and the [move to the Attic finished in October 2025](https://attic.apache.org/projects/mesos.html).

**HashiCorp Nomad.** The [Nomad documentation](https://developer.hashicorp.com/nomad/docs/what-is-nomad) describes a single-binary scheduler with a declarative job specification. A [task driver](https://developer.hashicorp.com/nomad/docs/job-declare/task-driver) is the component that runs a task. The documented built-in drivers include Docker for containers and Java for JAR files. The [Java driver](https://developer.hashicorp.com/nomad/docs/drivers/java) needs a Java installation on the client.

**Kubernetes.** A [Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) declares a Pod template and replica count. In a self-managed cluster, operators also own control-plane work such as [certificate management](https://kubernetes.io/docs/setup/best-practices/certificates/) and [cluster upgrades](https://kubernetes.io/docs/tasks/administer-cluster/cluster-upgrade/).

> **Capability snapshot as of 2026-12.** The Mesos row describes the historical design. **Lesson advice.** Check the current upstream documentation before choosing a platform.

| Project | What the team submits | Operating dependency to trace |
| --- | --- | --- |
| Swarm mode | A Docker service with a desired replica count | Docker Engines in the swarm and a manager that reconciles services |
| Mesos with Marathon | A request to the Marathon API to start, stop or scale an application | A framework scheduler that accepts resource offers from Mesos |
| Nomad | A job with a task driver for each task | Clients with the dependencies of the selected drivers, such as Java |
| Kubernetes | A Deployment with a Pod template and replica count | A control plane, including controllers and a scheduler, and nodes that run the containers |

---

## What declarative operation changes

Imperative operation specifies an action, such as starting another container on a particular host. In [declarative Kubernetes management](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/), the operator submits a description of the intended state. A [controller](https://kubernetes.io/docs/concepts/architecture/controller/) compares current state with that target and takes steps to bring the two closer. This process is called reconciliation. Docker Swarm mode also [reconciles declarative services](https://docs.docker.com/engine/swarm/#desired-state-reconciliation).

```text
Illustrative instructions for the launch scenario

Imperative: Start one replacement on host B now.
Declarative: Maintain three replicas of this version of the service.
```

In Kubernetes, the [API server exposes the API, and etcd holds cluster data](https://kubernetes.io/docs/concepts/architecture/). The node controller notices when a node goes down. A Deployment controller manages ReplicaSets, and the ReplicaSet controller maintains the requested Pod count. When a replacement Pod exists without an assigned node, the scheduler selects a feasible node. The kubelet on that node works to run its containers.

**Pause and predict:** if a Deployment declares three replicas and someone manually deletes two matching pods, what should a declarative system do after it observes the mismatch? Write the controller's next action and one condition that might stop it.

<details>
<summary>Check replica replacement and scheduling</summary>

The ReplicaSet controller creates replacement Pods. The scheduler still needs a feasible node for each Pod. If no node fits, the desired replica count still stands and the Pod stays unscheduled. The [scheduler documentation](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/) explains the feasibility check.

</details>

The declared intent and the API's report on current state answer different questions. A [Deployment's status](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#deployment-status) can report that a rollout has stalled. A version-controlled manifest can record what the team meant to deploy, and the live API object can show what the controllers are trying to reconcile.

**Lesson advice.** For the launch scenario, compare the live Deployment's desired count with its status before taking action. If a replacement stays unscheduled, ask whether the scheduler has a feasible node. Check that the maintained manifest still expresses the intended version before using it again.

---

## Experience, governance, and managed services

Google's [Borg paper abstract](https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/) describes a cluster manager that placed and managed jobs on shared machines. The [Omega paper abstract](https://research.google/pubs/omega-flexible-scalable-schedulers-for-large-compute-clusters/) describes schedulers that work in parallel against shared cluster state. The [Kubernetes project history](https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/) traces the project's start to Google engineers familiar with Borg and Omega. The [Google Research entry for Borg, Omega, and Kubernetes](https://research.google/pubs/borg-omega-and-kubernetes/) introduces an article about lessons from all three systems.

The engineers' [account of Borg's influence](https://kubernetes.io/blog/2015/04/borg-predecessor-to-kubernetes/) discusses four features. Two of them are Pods and labels. Borg could place a web server and its log collector together. In Kubernetes, containers in the same [Pod](https://kubernetes.io/docs/concepts/workloads/pods/) are likewise scheduled together. With labels, users can tag the same Pod with both its service name and its environment, such as staging or production.

The Cloud Native Computing Foundation (CNCF) hosts Kubernetes. The [Kubernetes project governance charter](https://raw.githubusercontent.com/kubernetes/steering/main/charter.md) assigns governance oversight to a project committee and delegates technical work to special interest groups. The [project's account of its relationship with CNCF](https://raw.githubusercontent.com/kubernetes/steering/main/operations/cncf-and-k8s.md) describes the foundation's legal and logistical support. Reading both documents shows who makes decisions and what hosting provides.

In [Amazon EKS](https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-concepts.html) and [Azure Kubernetes Service](https://learn.microsoft.com/en-us/azure/aks/intro-kubernetes), the provider operates the control plane. Users deploy and operate their workloads on the service.

**Lesson advice.** When comparing a managed offering with an internal or self-managed platform, write down who owns control-plane upgrades, troubleshooting, and migration. Check whether each option supports the integrations your workload depends on.

The [CNCF Spotify case study](https://www.cncf.io/case-studies/spotify/) reports that Spotify used its homegrown Helios orchestrator and that its engineering team wanted the support of a larger community. Services ran on both systems during the migration. The case study describes a migration in progress.

---

## How teams extend the API

A [Custom Resource Definition (CRD)](https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/) adds a resource type to the Kubernetes API. The API can store and serve objects of that type. A custom controller can watch those objects and act on them to make the declared state happen.

In a hypothetical backup integration, a custom resource could declare that a job should run each night. Adding the type lets the API accept that declaration. A controller still has to arrange the backup and report its result.

Other integrations can work with existing types. For example, the [Horizontal Pod Autoscaler](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) can adjust a Deployment's replica count based on metrics.

**Lesson advice.** Before adopting an extension, identify the API objects it owns, which controller acts on them, which [permissions](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) it needs, and how the team will verify upgrades and investigate failures.

---

## Orchestration milestones

| Date | Milestone |
| --- | --- |
| June 2014 | The [Kubernetes project's first commit](https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/) appeared on GitHub. Google [announced the open-source project at DockerCon](https://www.docker.com/blog/10-years-since-kubernetes-launched-at-dockercon/). |
| September 2014 | [Mesos 0.20.0](https://mesos.apache.org/blog/mesos-0-20-0-released/) added native Docker support. |
| November 2014 | Google offered an [alpha of Google Container Engine](https://docs.cloud.google.com/kubernetes-engine/docs/release-notes-archive), later called [Google Kubernetes Engine (GKE)](https://kubernetes.io/blog/2019/05/17/kubernetes-cloud-native-and-the-future-of-software/). |
| July 2015 | [Kubernetes 1.0 shipped](https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/). Google [announced Kubernetes as seed technology](https://www.cncf.io/announcements/2015/06/21/new-cloud-native-computing-foundation-to-drive-alignment-among-container-technologies/) for the new CNCF. |
| September 2015 | HashiCorp's source records [Nomad v0.1.0](https://github.com/hashicorp/nomad/commit/520763c0715ee88b6571db840e62fab186d7fe59). |
| March 2016 | [CNCF accepted Kubernetes](https://www.cncf.io/announcements/2016/03/10/cloud-native-computing-foundation-accepts-kubernetes-as-first-hosted-project-technical-oversight-committee-elected/) as its first hosted project and announced the planned transfer of its intellectual property. |
| June 2016 | Docker [announced Swarm mode in Engine 1.12](https://www.docker.com/blog/docker-1-12-built-in-orchestration/). |
| November 2017 | AWS [announced the Amazon EKS preview](https://aws.amazon.com/about-aws/whats-new/2017/11/introducing-amazon-elastic-container-service-for-kubernetes/). |
| March 2018 | CNCF [announced Kubernetes as its first graduated project](https://www.cncf.io/announcements/2018/03/06/cloud-native-computing-foundation-announces-kubernetes-first-graduated-project/). |
| June 2018 | [Amazon EKS](https://aws.amazon.com/blogs/aws/amazon-eks-now-generally-available/) and [Azure Kubernetes Service](https://azure.microsoft.com/en-us/blog/azure-kubernetes-service-aks-ga-new-regions-new-features-new-productivity/) became generally available. |
| August 2025 | The [Apache Software Foundation board](https://www.apache.org/foundation/board/minutes/2025/board_minutes_2025_08_20.html) retired Mesos. |

**Pause and predict.** Which timeline entry shows a provider releasing a managed service? Which shows a foundation accepting a project? What evidence would you need to explain why a particular team adopted Kubernetes?

<details>
<summary>Check the service and governance milestones</summary>

The June 2018 entry records managed service availability. The March 2016 entry records project acceptance. A team's own account, like the Spotify case study, can explain reasons its engineers reported. The timeline gives you dates and events to check against that account.

</details>

---

## Did You Know?

- The [Apache Attic record](https://attic.apache.org/projects/mesos.html) dates Mesos's promotion to an Apache top-level project to June 2013. It also lists where to read the retired project's website, source code, and board reports.

## Decision framework

**Lesson advice.** Use the same questions for each option. Write down what the sources establish and what your team still needs to test.

| Question | What to check |
| --- | --- |
| Who restores the intended state after a failure? | Describe what happens when the launch service loses one host. Identify which step the platform handles and which step remains with the operator. |
| How would we add a missing capability? | Locate the extension mechanism and identify the component and permissions it needs. Ask who would own its maintenance. |
| Who makes project decisions? | Read the project's governance documents. Check who can make changes and how the team would get help. |
| Can we operate it where the workload needs to run? | Check provider and self-managed options, required integrations, and how the team could move the workload later. |

**Lesson advice.** Consider [Docker Compose on a single server](https://docs.docker.com/compose/how-tos/production/) if the service can tolerate that server being unavailable. For a service that must survive losing a host, compare what restores replicas and how traffic reaches the replacements. For a private orchestrator, name the people who will maintain and test those mechanisms.

**Lesson advice.** Write down one finding that would make you change your recommendation. Examples include a workload that cannot be repackaged, a recovery objective the current design cannot meet, and an integration your team would have to maintain itself.

---

### Worked example: schedule a Java batch job

**Hypothetical scenario:** A separate team runs a nightly inventory report from an existing JAR. The organization allows that file on its workers and has a team that updates Java on those machines. The job must run on schedule and report failures. The team is comparing Nomad and Kubernetes.

**Technical evidence.** The [Nomad Java driver](https://developer.hashicorp.com/nomad/docs/drivers/java) runs a JAR and needs Java on the client. A [Kubernetes Pod](https://kubernetes.io/docs/concepts/workloads/pods/) runs containers. Those facts give the team two packaging and maintenance paths to compare.

**Historical evidence.** The [Spotify case study](https://www.cncf.io/case-studies/spotify/) reports that Spotify wanted software supported by a larger community. Services ran on Kubernetes and Helios during the migration. The example gives this team a reason to compare ongoing maintenance responsibilities.

**Inference and recommendation.** “Trial Nomad first if the existing Java maintenance process covers the Nomad clients. That lets us evaluate the JAR workflow directly. If we package the Java runtime and job in an image, assign someone to rebuild the image for Java updates. Before adopting either option, propose a test that makes a job fail and checks whether the on-call team sees the failure.”

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Treating every failed check as a rejection | Separate hard requirements from preferences. A missing required integration may stop the choice. A team willing to operate a private scheduler can account for that responsibility in its comparison. |
| Using an announcement as proof that a dependency can move | Check the dependency in the target environment. An availability announcement can establish when a provider offered a service. Check whether the workload can use the target's storage, networking, and identity setup. |

## Quiz

<details><summary>1. A startup proposes a script that connects to several hosts, starts containers, checks them every few minutes and restarts failed processes. What risk should the team investigate first?</summary>

**Lesson advice.** Ask what the proposed script does if the whole host disappears, and who will test and maintain the path that places and starts a replacement elsewhere. This is a separate responsibility from building the container image.

</details>

<details><summary>2. A hypothetical single-cloud orchestrator schedules some tasks faster in one benchmark. What would help you decide whether to adopt it?</summary>

**Lesson advice.** Check whether the benchmark matches your workload. Then compare who maintains the integrations you need, where the workload can run and what you would have to change to move it. The hypothetical benchmark measures scheduling performance in its tested conditions.

</details>

<details><summary>3. Swarm mode and Kubernetes can both replace a missing replica. What other requirement could change the choice?</summary>

**Lesson advice.** Compare an existing Docker Engine workflow or a required integration. For example, identify the storage the service needs, then check whether each platform and target environment can provide it. Shared replacement behavior alone leaves that requirement unanswered.

</details>

<details><summary>4. A Deployment declares three replicas. The ReplicaSet has created a third Pod, but that Pod has no node because none can meet its requests. Which step needs attention?</summary>

The ReplicaSet has already acted on the desired count. The scheduler has no feasible node for the remaining Pod. Another Pod with the same requirements would encounter the same constraint.

</details>

<details><summary>5. Does Spotify's case study establish how much another team would save by replacing an internal orchestrator?</summary>

Spotify's account describes its maintenance concerns and the decision to migrate alongside Helios. The figures in that account describe Spotify's own workloads.

</details>

<details><summary>6. A design proposal recommends Mesos for a new service because of resource offers. What else should it establish?</summary>

**Lesson advice.** Name the framework that would handle the service, and who would support and maintain the resulting system. Apache retired Mesos in 2025. Verify who would support a new deployment.

</details>

<details><summary>7. A team is evaluating a Kubernetes controller that introduces a custom resource type. What belongs in the plan beyond installing the CRD?</summary>

**Lesson advice.** Identify which controller watches the objects and what it does with them. Check the permissions it needs and how to see whether it has reconciled the request. The CRD adds the API type, while the controller implements the behavior.

</details>

<details><summary>8. A team runs containerized web services and has Java jobs distributed as JAR files. Which workload packaging requirements would you compare between Nomad and Kubernetes?</summary>

**Lesson advice.** For Nomad, check where the Java driver can find a Java installation and how the job supplies its JAR. For Kubernetes, check whether the team can package the Java program in a container image and maintain that image. Then compare who will own updates and failure recovery.

</details>

<details><summary>9. Two containers run one internal tool on a single server. The users can wait for an operator to restore the server after a failure. The team has no other platform requirements. Which option would you evaluate first?</summary>

**Lesson advice.** Evaluate Compose on a single server first. The current scenario permits manual host recovery, so verify how an operator would deploy the two containers and restore any data the tool needs. Revisit the platform choice if the team later needs replacement on another host without waiting for manual recovery.

</details>

---

## Hands-On Exercise: Written orchestration reflection

Write a short recommendation for the hypothetical launch team using the lesson and its linked sources. The deliverable is a written comparison.

1. **Name the operating problem.** The team already has container images. Its web service needs three replicas and must recover from the loss of one host. Describe one placement or recovery job a restart script would have to handle, and who would maintain it.
2. **Compare two options.** Compare Kubernetes with a second option from the lesson. Pick a requirement that could change the choice. For each option, identify what the team submits, the component that acts on it, and one extension, governance, or provider responsibility. For Kubernetes, distinguish the declared target from what a controller does when the current state differs.
3. **Make the recommendation.** Cite a technical mechanism and a historical source. If you use Spotify, say what was still in progress at the time of the account. Explain what each source establishes, label your inference, and propose one test that could change your recommendation.
4. **Change a constraint.** Suppose the service can tolerate a whole host being unavailable until an operator intervenes. Revisit your choice. Explain when the simpler platform fits and who would own recovery.

<details><summary>Hint for identifying a recovery dependency</summary>

**Lesson advice.** For each option, identify who notices the host failure, who starts a replacement on a surviving host and how clients reach it. In Kubernetes, use the node controller, ReplicaSet, scheduler and Service to trace those steps.

</details>

<details><summary>Hint for separating evidence from your recommendation</summary>

**Lesson advice.** Start one sentence with "The source describes" and the next with "For this team, I infer". If your inference depends on local response time or costs, say what you would measure to check it.

</details>

### Transfer the diagnosis to a replica change

Practise diagnosing the operating risk of a manual change. During a different incident, an operator raises the live Deployment's desired count. Later, an engineer reapplies the maintained manifest, which still records the old count. What should the service owner compare before another change, and which record belongs in the next review?

<details><summary>Check the configuration the next apply would use</summary>

**Lesson advice.** Confirm the intended count with the service owner, then compare the live object and maintained manifest. Reapplying a manifest that still declares the old value can restore the old count. Record the agreed value in the manifest the team uses to make changes and verify the live object's resulting spec and status.

</details>

### Success criteria

- [ ] You diagnose an operating risk of manually managed orchestration by distinguishing packaging, placement, and recovery and naming a maintenance owner.
- [ ] You compare at least two options on a requirement that could change the choice.
- [ ] You distinguish a declared target from the controller action that moves the system toward it and name an extension, governance, or provider responsibility.
- [ ] You evaluate evidence about declarative operation and document an extension, governance, or managed-provider claim relevant to the choice.
- [ ] You cite a technical source and a historical source, state what each establishes, and label an inference.
- [ ] You identify a simpler option, state when it could fit, and propose a test that could change your original recommendation.
- [ ] You revisit the decision when host-loss recovery becomes optional.

<details><summary>Check your recommendation</summary>

**Lesson advice.** If your answer is “use Kubernetes because Spotify did,” name the launch team's requirement and the mechanism that addresses it. If your answer is “Swarm can recover replicas, so the two systems are equivalent,” check one requirement beyond replica replacement. If you choose a single-server setup after the constraint changes, name who restores service when that server goes down. Revise any part of your recommendation whose evidence only establishes a capability you have already shown both options share.

</details>

---

## Sources

- [Docker's container guide, including images](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-an-image/)
- [Kubernetes scheduler](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/)
- [Kubernetes ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Kubernetes Service](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Docker Engine Swarm mode](https://docs.docker.com/engine/swarm/)
- [Docker Swarm mode concepts](https://docs.docker.com/engine/swarm/key-concepts/)
- [SwarmKit license](https://raw.githubusercontent.com/moby/swarmkit/074508be6b394a83397ac7896054a481c5b663ba/LICENSE)
- [Classic Swarm README](https://raw.githubusercontent.com/docker-archive/classicswarm/3cc018dc2cd0af0880330bd75bd351bbf54fde9c/README.md)
- [Apache Mesos architecture](https://mesos.apache.org/documentation/architecture/)
- [Marathon project README](https://raw.githubusercontent.com/d2iq-archive/marathon/90619da70d79a2ecf19368a21c6a695ea981bd74/README.md)
- [Chronos project README](https://raw.githubusercontent.com/mesos/chronos/c1348ddfd80eb8f888418805005066c230fc6ad2/README.md)
- [Apache board minutes](https://www.apache.org/foundation/board/minutes/2025/board_minutes_2025_08_20.html)
- [Apache Attic record for Mesos](https://attic.apache.org/projects/mesos.html)
- [HashiCorp introduction to Nomad](https://developer.hashicorp.com/nomad/docs/what-is-nomad)
- [HashiCorp Nomad task drivers](https://developer.hashicorp.com/nomad/docs/job-declare/task-driver)
- [HashiCorp Nomad Java driver](https://developer.hashicorp.com/nomad/docs/drivers/java)
- [Kubernetes certificate requirements](https://kubernetes.io/docs/setup/best-practices/certificates/)
- [Kubernetes cluster upgrades](https://kubernetes.io/docs/tasks/administer-cluster/cluster-upgrade/)
- [Kubernetes declarative object management](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)
- [Kubernetes controllers](https://kubernetes.io/docs/concepts/architecture/controller/)
- [Docker Swarm mode reconciliation](https://docs.docker.com/engine/swarm/#desired-state-reconciliation)
- [Kubernetes cluster architecture](https://kubernetes.io/docs/concepts/architecture/)
- [Kubernetes Deployment status](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#deployment-status)
- [Google's Borg paper abstract](https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/)
- [Google's Omega paper abstract](https://research.google/pubs/omega-flexible-scalable-schedulers-for-large-compute-clusters/)
- [Kubernetes project history](https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/)
- [Google Research publication entry for Borg, Omega, and Kubernetes](https://research.google/pubs/borg-omega-and-kubernetes/)
- [Kubernetes project account of Borg's influence](https://kubernetes.io/blog/2015/04/borg-predecessor-to-kubernetes/)
- [Kubernetes Pods](https://kubernetes.io/docs/concepts/workloads/pods/)
- [Kubernetes Steering Committee charter](https://raw.githubusercontent.com/kubernetes/steering/main/charter.md)
- [Kubernetes project relationship with CNCF](https://raw.githubusercontent.com/kubernetes/steering/main/operations/cncf-and-k8s.md)
- [Amazon EKS documentation](https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-concepts.html)
- [Microsoft AKS documentation](https://learn.microsoft.com/en-us/azure/aks/intro-kubernetes)
- [CNCF's Spotify case study](https://www.cncf.io/case-studies/spotify/)
- [Kubernetes custom resources](https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/)
- [Kubernetes Horizontal Pod Autoscaler](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/)
- [Kubernetes role-based access control](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
- [Docker's account of the DockerCon announcement](https://www.docker.com/blog/10-years-since-kubernetes-launched-at-dockercon/)
- [Mesos 0.20.0 release announcement](https://mesos.apache.org/blog/mesos-0-20-0-released/)
- [Google Kubernetes Engine release notes archive](https://docs.cloud.google.com/kubernetes-engine/docs/release-notes-archive)
- [Kubernetes project history of Google Kubernetes Engine (GKE)](https://kubernetes.io/blog/2019/05/17/kubernetes-cloud-native-and-the-future-of-software/)
- [CNCF founding announcement](https://www.cncf.io/announcements/2015/06/21/new-cloud-native-computing-foundation-to-drive-alignment-among-container-technologies/)
- [Nomad v0.1.0 commit](https://github.com/hashicorp/nomad/commit/520763c0715ee88b6571db840e62fab186d7fe59)
- [CNCF acceptance announcement](https://www.cncf.io/announcements/2016/03/10/cloud-native-computing-foundation-accepts-kubernetes-as-first-hosted-project-technical-oversight-committee-elected/)
- [Docker Engine 1.12 announcement](https://www.docker.com/blog/docker-1-12-built-in-orchestration/)
- [Amazon EKS preview announcement](https://aws.amazon.com/about-aws/whats-new/2017/11/introducing-amazon-elastic-container-service-for-kubernetes/)
- [CNCF Kubernetes graduation announcement](https://www.cncf.io/announcements/2018/03/06/cloud-native-computing-foundation-announces-kubernetes-first-graduated-project/)
- [Amazon EKS general availability announcement](https://aws.amazon.com/blogs/aws/amazon-eks-now-generally-available/)
- [Azure Kubernetes Service general availability announcement](https://azure.microsoft.com/en-us/blog/azure-kubernetes-service-aks-ga-new-regions-new-features-new-productivity/)
- [Docker Compose production documentation](https://docs.docker.com/compose/how-tos/production/)

---

## Next Module

[Module 1.2: Declarative vs Imperative - The Philosophy](../module-1.2-declarative-vs-imperative/)
