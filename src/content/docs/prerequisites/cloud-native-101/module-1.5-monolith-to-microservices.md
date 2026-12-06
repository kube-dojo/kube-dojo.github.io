---
revision_pending: false
title: "Module 1.5: From Monolith to Microservices"
slug: prerequisites/cloud-native-101/module-1.5-monolith-to-microservices
sidebar:
  order: 6
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 45–60 minutes (reading and design exercise)
>
> **Prerequisites**: [What Is Kubernetes?](../module-1.3-what-is-kubernetes/). Be ready to describe a Pod and a Deployment.

---

## What you'll be able to do

- Compare a modular monolith and independent services by release, scaling, data ownership, and debugging.
- Design one service extraction with a concrete reason, a data owner, and a rollback decision.
- Map six Kubernetes mechanisms to operational needs for a workload.
- Choose when a workflow should wait for a response or finish later, and distinguish the roles of a gateway, sidecar, and service mesh.

## Why this module matters

Hypothetical scenario. A retailer runs catalog, checkout, and image processing in one application. Catalog imports generate image previews and use enough CPU to slow checkout. The team can add copies of the entire application or move image processing into a service that can run more copies independently. Before choosing, compare what would change in the release process and on a busy day.

A monolith ships as one deployable application. A modular monolith keeps that single release while giving internal modules clear interfaces. An interface describes what a caller can ask a module to do and what it returns. A catalog fix can stay within the catalog module, while shipping the fix still means releasing the whole application.

A microservice implements a business capability and can be deployed independently. Its callers use a contract, which specifies the requests or messages the service accepts and what they mean. Teams can release a service on its own when changes preserve the contracts its callers depend on.

| Decision | Modular monolith | Independently deployable services |
| --- | --- | --- |
| What ships together? | Release the whole application. | Release the changed service if its contracts remain compatible. |
| What gets more copies? | Replicate the application when it needs more capacity. | Replicate the service under pressure. |
| Who controls the data? | Modules can use a shared database. | Give the owning service control of its data. Other services use its interface. |
| How do you follow a request? | Follow the calls inside the application. | Pass a shared trace ID, an identifier for the request's path, between services and match their log entries by that ID. |

If two services change the same database tables, a schema change can force both teams to coordinate their releases. Separate processes can still have tightly coupled releases. One way to test a proposed boundary is to ask what else must change when one team updates its code or data.

**Diagnose a slowdown.** Consider a second possible cause for the retailer's checkout slowdown. Catalog imports and checkout use the same database. Suppose an import consumes the database's available CPU. What would you check first if checkout becomes slow at the same time?

<details>
<summary>Check the shared-database prediction</summary>

Check whether checkout is waiting for its own database queries. The import and checkout share the database's CPU, so saturation can slow both even when their modules never call each other.

</details>

## Work through one extraction

Keep work with unclear boundaries inside the modular monolith. Consider an extraction when you can name a workload that needs independent scaling or a capability that repeatedly needs its own release. Compare that benefit with the cost of operating a separate service, including its network calls, logs, and data contract.

In the retailer scenario, measure which work is consuming CPU before splitting anything. Suppose the team confirms that generating image previews is the expensive step. Give the preview service one job. Have it generate a smaller image for the catalog. Leave checkout and catalog editing in the monolith.

Adding whole-application copies can spread the import load if there is spare CPU and imports can run on those copies. Each new copy also runs checkout and catalog. Scaling only the preview service concentrates the extra capacity on the work that needs it. Compare that benefit with the work of operating a separate service.

1. **Define the boundary.** Catalog owns product records. Let the preview service own preview status and output. Catalog can request a preview using an image identifier and ask whether it is ready at a status endpoint, an address for those requests.
2. **Choose the response.** Shoppers can browse the catalog while previews are generated. Put the preview request in a queue that holds it until a worker can take it. Confirm that the request was accepted and show the preview as pending while the worker generates it.
3. **Try the new path.** Route only new preview requests for a pilot group to the new service. Measure checkout response time during imports and how long accepted images wait for their previews.
4. **Plan the return path.** Agree on a checkout latency or preview-wait limit up front. If the pilot exceeds that limit, send new preview requests back to the monolith. Keep the pilot workers and status endpoint running until they finish jobs already in the pilot queue. Those jobs still have a status at the preview service, so users can keep checking there.

Keep the data boundary in the plan even if the first test uses very little traffic. If the preview service owns status, ask it for that status through its interface. Reading or writing its tables directly ties callers to its table layout.

## Choose where the caller waits

A synchronous call waits for a response. Use that approach when the caller needs an answer to take its next step. If checkout requests a price before submitting an order, a slow price service can delay checkout. Give the call a timeout, which sets how long the caller will wait, and decide what checkout will show when it cannot obtain a price.

An asynchronous workflow lets a worker handle a message after the caller has handed off the work. In the preview example, a queue holds accepted requests until a worker can process them. When workers fall behind, the queue can grow while uploads continue to be accepted. A pending status tells a user which step has completed. Monitor how long work waits in the queue.

When a call times out, the caller may be unsure whether the original request succeeded. Use the same job identifier on a retry so the worker can recognize a duplicate. This is an example of idempotency, where repeating the operation has the same intended effect as doing it once.

## Match Kubernetes mechanisms to the workload

A Pod groups one or more containers that run together. A replica is one copy of a workload. A rollout applies a new workload version. A rolling update replaces the existing Pods in stages. In this example, assume catalog and preview data live outside the containers. A Deployment can run the monolith or the extracted preview service. Give the preview service its own Deployment so you can set its replica count and roll it out separately.

| Need | Mechanism | What to check in the preview example |
| --- | --- | --- |
| Run copies of the work and update them gradually. | A Deployment manages replica counts and can roll out changes to Pods gradually. | Check the replica count and whether the rollout progresses. |
| Give callers a stable address when Pods change. | A Kubernetes Service gives callers an address for a set of Pods, and cluster DNS gives the Service a name. | Check that catalog uses the Service name for preview status. |
| Keep a started Pod out of regular Service traffic until it can answer. | A readiness probe checks whether a container is ready to serve requests. A failed check can remove the Pod from regular Service traffic. | Check that a Pod still loading the program that generates previews is marked unready. |
| Restart a container that has stopped making progress. | A liveness probe can trigger a container restart after enough failures. | Check how the process reports that it is stuck. |
| Supply settings that can vary by environment. | A ConfigMap holds non-sensitive configuration apart from the image. | Identify which preview size setting belongs in configuration. |
| Supply a credential needed by the workload. | A Secret holds sensitive data for a workload to consume. | Identify the credential the preview worker needs to access image storage. |

A readiness failure affects traffic eligibility. A liveness failure can cause a restart. Choose what each probe checks by asking whether the process should wait before accepting traffic or whether restarting it could fix the problem.

Define who owns preview status and what to show while a preview is pending in the application design. Use the Deployment, Service, and probes to run that design.

## Compare a gateway, a sidecar, and a mesh

| Pattern | Where it acts | Decision and cost |
| --- | --- | --- |
| API gateway | At the entry point for client requests. | Use it to route requests to backends behind a stable external interface, such as a single public address. Include the gateway when tracing client failures. |
| Sidecar | Beside an application, for example as a helper container in the same Pod. | Use a sidecar for a helper that needs to run alongside that application, such as a log collector. Include its CPU and memory in the workload plan. |
| Service mesh | Across traffic between services. | A mesh can use proxies to handle traffic on behalf of the services and apply shared policy. For example, mutual TLS encrypts a connection and lets both peers verify each other's identities. Plan for configuring traffic policy and investigating proxy or certificate problems. |

**Place a helper.** Each preview Pod writes a local log file. It can share storage with a log collector that needs access to that file. Where would you run the collector, and how many copies would you plan for as the preview workload grows?

<details>
<summary>Check where the collector runs</summary>

Put a log-collector sidecar in each preview Pod and give both containers access to the log volume. Account for a collector alongside each preview replica.

</details>

## Decision framework

1. List which changes ship together and which work needs capacity at a different time from the rest of the application.
2. Keep the modular monolith when the same team can release the work together and you cannot identify a worthwhile split.
3. When you can name one bottleneck, sketch a single extraction. Name its owner and what callers need from it.
4. Draw the normal request path and one failure path. Check which work finishes during the request and which work can finish later.
5. State what you will measure, when you would stop the pilot, and how you would handle accepted work.

## Did you know?

Two services can use one database server while keeping their own schemas and exclusive access to their own tables. Both still draw on the server's CPU and memory.

## Common mistakes

| Mistake | What to check |
| --- | --- |
| Counting services to judge independence. | Ask which other components must ship when one capability changes. |
| Giving several services direct write access to one service's tables. | Find the owner of the data and define an interface for the other writers. |
| Reading an acknowledgement as completion. | Check whether the worker processed the request and what status the user sees. |
| Using liveness to keep an initializing Pod out of traffic. | Use readiness for traffic eligibility and reserve liveness for a condition a restart could fix. |

## Quiz

<details>
<summary>A separate billing process must always ship with checkout after a schema change. What evidence would you look for before calling it independently deployable?</summary>

Look for a billing change that preserves checkout's contract and ships by itself. Shared tables can force checkout and billing to change and ship together.

</details>

<details>
<summary>Several uploads return accepted while their previews are still pending. What observation tells you whether preview work is falling behind?</summary>

Measure how long the queued jobs wait and check whether completed previews are keeping pace with accepted requests. The acknowledgement covers acceptance. The worker completes the preview later.

</details>

<details>
<summary>The team plans to change preview size and ship a new image. A Pod running the new image has started, but its image program is still loading. What holds the size setting, what rolls out the image, and what signals whether traffic should reach the Pod?</summary>

Put the size setting in a ConfigMap. Use a Deployment to roll out Pods with the new image. Use readiness to keep the Pod out of regular Service traffic until the program can respond.

</details>

<details>
<summary>A team wants one public URL for catalog requests and one policy for encrypted connections between internal services. Which pattern handles each need? What extra work would the team take on with a mesh?</summary>

Use an API gateway for the public entry and routing. A mesh can apply the connection policy between services. The mesh also needs configuration and troubleshooting when a proxy or certificate fails.

</details>

## Hands-On Exercise

Write a short design review for the scenario below. Work on paper or in a text editor. Sketch the report extraction for Tasks 3–5 even if you recommend scaling the portal first.

### Setup

Hypothetical scenario. A support portal ships ticket editing, search, and reporting as one application. During the monthly reporting period, generating large reports uses enough CPU to slow ticket edits. A report may finish later, while an agent needs immediate confirmation that a ticket edit was saved. The portal team wants to keep search and ticket editing in its next release. In the pilot, the report worker runs alongside an endpoint that answers status requests. The worker uses a credential to read ticket data through the portal's interface.

### Tasks

1. **Classify the starting point.** Name the release boundary. Draw the current application and mark which work competes for CPU.
2. **Choose a change.** Compare adding more copies of the portal with moving report generation to its own service. Name the data owners and how reporting would get the ticket data it needs. Explain why you would leave search and editing together and how you would follow one report request under each design.
3. **Trace two paths.** Decide what the agent waits for when saving a ticket and what they see when requesting a report. Show what users see when a report takes longer than usual.
4. **Map the runtime needs.** Use the Kubernetes table to name a mechanism for each of the six needs that apply to the report workload and its status endpoint. State an observation you would check for each mechanism.
5. **Decide when to stop.** Pick an observation of ticket editing and one of report completion. Say which change would make you stop the pilot, where to send new work, and what to do about accepted work.

**Start here.** Put the slow work on the diagram before drawing a service boundary. Then mark the point where a user needs an answer.

<details>
<summary>Get a more specific hint</summary>

For Task 2, list which parts get extra copies in each design. For Task 3, start with when the portal can report that it saved an edit. For Task 4, start with reaching the status endpoint while Pods change. For Task 5, circle jobs the pilot has already accepted. Ask which component still knows their status after you redirect new requests.

</details>

### Transfer the wait decision to appointment booking

Apply Task 3's decision about when a user needs to wait. Suppose an appointment system moves booking confirmations into a separate service. A patient needs to know whether a slot is booked before leaving the page. How would a slow confirmation service affect your design? Explain what to show on success and on a timeout.

<details>
<summary>Check the transfer to appointment booking</summary>

Wait for confirmation before telling the patient that the slot is booked. On timeout, tell the patient that the booking status is unknown. Use the same request identifier if the application retries the booking. Include that dependency and its delay when deciding whether to split.

</details>

### Success criteria

- [ ] Your comparison says what the modular monolith releases together and what the report service could release independently.
- [ ] Your proposal names the CPU problem, data owners, where to trace a report request, and the benefit the extraction would need to show.
- [ ] The user can distinguish a saved edit, an accepted report request, and a completed report.
- [ ] Each Kubernetes mechanism has an observation that would help you check it.
- [ ] Your stop condition accounts for both new requests and work already accepted.

<details>
<summary>Compare your reasoning with a sample review</summary>

The portal has one release. Try adding portal copies first if the cluster has spare CPU and report work can use those copies. That keeps the existing release and data boundaries. Choose a separate report service if the test shows a need to add capacity for reports independently, and account for its extra queue and status endpoint. Leave editing and search together because the scenario gives no separate load or release problem for them. The portal owns ticket records and the report service owns job status, so use the portal's interface to get ticket data. Follow the call within the monolith before the split. After the split, match the request's trace ID in portal and report service logs.

Wait for the result of saving a ticket because the agent needs confirmation before moving on. Acknowledge a report request after acceptance because the agent can continue their other work. If the report takes longer than usual, show that it is still pending and give the agent a way to check its status. In the runtime plan, pair each object or check with an observation.

- Deployment. Check the report replica count and rollout progress.
- Service. Check that the portal reaches report status using the Service name after a Pod change.
- Readiness. Check whether a Pod that is still starting stays out of regular traffic.
- Liveness. In your test plan, look for a container restart after a stalled report worker fails its liveness checks.
- ConfigMap. Check that the worker uses the specified report format.
- Secret. Check that the workload can use its credential to read ticket data.

Compare ticket edit response time and report wait time under the same test load. If the pilot exceeds your limit, route new report requests back to the portal. Keep the report service processing its existing queue and answering status requests until those jobs finish. The report service already owns their status.

</details>

## Sources

- [Microsoft .NET architecture guide on monolithic applications](https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures)
- [Azure Architecture Center on microservices](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices)
- [Azure Architecture Center on microservices readiness](https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/microservices-assessment)
- [AWS Prescriptive Guidance on incremental extraction](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html)
- [Azure Architecture Center on communication between services](https://learn.microsoft.com/en-us/azure/architecture/microservices/design/interservice-communication)
- [Azure Architecture Center on API gateways](https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway)
- [Azure Architecture Center on sidecars](https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar)
- [Istio service mesh overview](https://istio.io/latest/docs/overview/what-is-istio/)
- [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes Services](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/)
- [Kubernetes ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/)
- [Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [Kubernetes DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes Pods](https://kubernetes.io/docs/concepts/workloads/pods/)
- [Azure Architecture Center on queues under load](https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling)
- [Amazon Builders' Library on retry identifiers](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)
- [Istio security and mutual TLS](https://istio.io/latest/docs/concepts/security/)
- [Kubernetes sidecar containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/)
- [OpenTelemetry context propagation and log correlation](https://opentelemetry.io/docs/concepts/context-propagation/)

## Next Module

Continue with [Kubernetes Basics: Your First Cluster](/prerequisites/kubernetes-basics/module-1.1-first-cluster/).
