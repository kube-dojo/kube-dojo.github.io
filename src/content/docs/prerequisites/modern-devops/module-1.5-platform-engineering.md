---
title: "Module 1.5: Platform Engineering Concepts"
slug: prerequisites/modern-devops/module-1.5-platform-engineering
sidebar:
  order: 6
revision_pending: false
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (long-form read + design exercise)
>
> **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/), [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/), [Module 1.3: CI/CD Pipelines](/prerequisites/modern-devops/module-1.3-cicd-pipelines/), and [Module 1.4: Observability Fundamentals](/prerequisites/modern-devops/module-1.4-observability/).

---

## Learning Outcomes

By the end of this module, you will be able to:

- **Design** an internal platform boundary that reduces cognitive load and still lets a product team provide a capability the platform does not offer.
- **Compare** platform engineering, site reliability engineering, and DevOps by the question each discipline answers.
- **Evaluate** whether further platform investment is warranted, using the cost of a higher maturity level and the product signals in the CNCF model.
- **Formulate** a golden path as documentation and a template for one common scenario.
- **Measure** a platform with user satisfaction, the wait from request to fulfillment, and the four delivery metrics named by the CNCF Platforms White Paper.

## Why This Module Matters

**Hypothetical scenario:** A payments company has several product teams and no shared path for routine delivery work. A one-line dependency bump becomes a week of coordination: each team edits its own delivery files, waits on a database change, and hunts for the dashboard and the on-call rotation. The company says every team owns its services. In practice, feature developers spend their attention on infrastructure steps they rarely repeat often enough to learn well.

The [CNCF Platforms White Paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) describes that shift. Flexible services for infrastructure and for developer work have moved supporting responsibility onto product teams. Those teams then spend more time and cognitive energy on infrastructure, and less time on value their organization recognizes. The paper's reasons to invest in a platform start with reducing that cognitive load, and continue with reliability and resiliency from experts dedicated to configure and manage the shared capabilities, reuse of platform tools and knowledge across teams, governance of those capabilities, and productive use of public clouds and other managed offerings while keeping control of the user experience.

A platform, in the [Platforms Working Group glossary](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md), is a collection of capabilities, documentation, and tools that support developing, deploying, operating, or managing the delivery of products and services. It may include web portals, APIs, CLIs, protocol definitions, documentation, standards, or golden-path templates. The same glossary says a platform may be called an internal developer platform, a delivery platform, or a platform as a service (PaaS) when it is adopted from outside the organization. The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) says these platforms target an enterprise's internal users, and that it often calls them internal platforms.

## What an internal platform is

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) defines a platform for cloud-native computing as an integrated collection of capabilities, defined and presented according to the needs of the platform's users. It is a cross-cutting layer that keeps the experience of acquiring and integrating typical capabilities consistent. The experiences it names include web portals, project templates, and self-service APIs.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) separates two jobs. The platform provides the capabilities users need. The platform team does not have to implement every capability itself. Managed service providers or dedicated internal teams can maintain the backing implementations. The platform is the thinnest reasonable layer that keeps those implementations consistent and still meets the organization's requirements. The paper's own small example is a wiki page that links to the procedures for provisioning capabilities from providers.

Product teams meet that layer because cloud-style systems split supporting capabilities from application logic. The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) lists the kind of resource that split creates: databases and object stores, message queues and brokers, observability collectors and dashboards, user directories and authentication systems, and task runners and reconcilers. An internal platform provides those resources in ways that make them easy to integrate.

```mermaid
flowchart TD
    DP["DEVELOPER PORTAL (GUI)<br>(Service Catalog, Scaffolding, Documentation, Metrics, Ownership)"]
    PO["PLATFORM ORCHESTRATOR / API<br>(Translates developer intent into infrastructure configurations)"]
    CI["CI/CD PIPELINE<br>(GitHub Actions, GitLab CI)"]
    IaC["INFRASTRUCTURE AS CODE<br>(Terraform, Crossplane)"]
    RE["RUNTIME ENVIRONMENT<br>(Kubernetes, AWS, GCP)"]

    DP -- "API / Git Commits" --> PO
    PO --> CI
    PO --> IaC
    PO --> RE
```

The figure is this module's map of that request path. Its parenthetical names are labels on the map. The dated snapshot later in the module is the [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md)'s example-project list.

**Pause and predict.** A product developer needs a database and clicks the developer portal in the figure. Name the box that keeps the database server, and name the box that has to run before a locator comes back. Write both before you open the feedback.

<details>
<summary>Who keeps the backing implementation</summary>

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) says managed service providers or dedicated internal teams can maintain the backing implementations. The platform is the thinnest reasonable layer that keeps those implementations consistent and still meets the organization's requirements.

**Lesson advice.** Read the runtime box as that backing implementation. Read the developer portal as the thin layer the developer touches. If the click never reaches the orchestrator box, the request is still waiting on a person, which is not yet the paper's self-service example.

</details>

## Platform as a product

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md)'s first platform attribute is "platform as a product." The platform exists to serve its users' requirements, and it should be designed and evolved from those requirements, as other software products are. It should provide capabilities for the most common use cases across product teams, and put those ahead of a capability that only one team uses.

The [glossary's platform team](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md) is the people who build and manage the platform. Platform engineers focus on the tools and capabilities in the platform experience. The glossary also names a platform product manager role, which focuses on internal customer needs and the organization's broader goals, and later specialist roles such as technical writers and developer advocates.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) assigns the platform team three jobs: research user requirements and plan a feature roadmap; market and advocate for the platform; and manage the interfaces for using and observing capabilities, including portals, APIs, documentation, templates, and CLI tools. The ways it lists for learning those requirements are user interviews, hackathons, issue trackers, surveys, and direct observation of usage. It warns that releasing features without feedback, or relying on top-down mandates for adoption, is almost certain to meet resistance. Its suggested counter is to include product managers from the start to share roadmaps, gather feedback, and represent the needs of platform users.

**Lesson advice.** When adoption is low, interview and observe users before you require migration. The white paper treats a mandate without feedback as a likely source of resistance, and it treats user requirements as the input to the roadmap.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) also says a platform team does not necessarily run compute, network, storage, or other services. It should rely on externally provided services as much as possible, and build and maintain its own capability only when that capability is not available from a managed provider or an internal infrastructure team. The team is most responsible for the interfaces and the user experience: the GUI, the CLI, and the API.

## Golden paths and self-service

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) describes a golden path as a bundle that often includes an initial project template and documentation. Its example is a reusable supply-chain workflow for building, scanning, testing, deploying, and observing a web application on Kubernetes. Documentation and onboarding are a platform attribute because users need docs and examples in order to consume the services.

The [Platform Engineering Maturity Model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md) uses "paved roads" and "golden paths" for documentation and templates that define how to provision and manage typical capabilities with compliant, tested patterns. At that interface level, the model says some users can follow the path alone, and that the path often still requires deep domain expertise, so maintainer support remains necessary. A later interface level is self-service: solutions that give users autonomy and require little support from maintainers, with consistent interfaces so the experience carries from one capability to another.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md)'s self-service attribute says users must be able to request and receive capabilities autonomously and automatically, on demand, with minimal manual intervention. Its example is a user who requests a database and receives its locator and credentials from a command-line tool or a form on a web portal.

**Lesson advice.** For a first supported path, choose a capability the white paper calls frequently required and undifferentiated, such as pipelines, databases, or observability. Make the template and the documentation excellent for that one path before you promise the same support for every workload.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) treats the platform as optional and composable. Product teams should be able to use only part of the offering. When the platform does not provide a needed capability, the product team should be able to provide and operate that capability itself. The paper's example is a graph database: if the platform does not offer one, the product team can provision and operate it.

**Lesson advice.** Publish the escape hatch in the same place as the golden path. State which capabilities the platform offers, and state that a team which brings its own capability also operates that capability. Do not describe the exception as supported in the same way as the path.

## Cognitive load and the thinnest viable platform

The [glossary](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md) defines cognitive load as the mental costs a user pays before they benefit from a platform capability. It names three types. Germane load is job-specific problem solving. Intrinsic load is onboarding of new information or processes to finish the task. Extraneous load is distractions from the focused task. The glossary says organizations are healthiest when the platform lets users focus on germane load, simplifies intrinsic load, and minimizes extraneous load.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) calls reduced cognitive load an essential goal. The platform should encapsulate implementation details and hide complexity that comes from its architecture. Its example is delegation to a cloud provider that users do not have to see. Hiding that complexity is not the same as leaving users unable to configure and observe the service. The paper says users must not be responsible for operating the offered services, and the database server is the example of work they should not take on.

Thinnest viable platform, in the [glossary](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md), is a concept initially defined in the book Team Topologies by Matthew Skelton and Manuel Pais. The glossary's summary is a balance between a small yet effective platform, so teams building on it can accelerate and simplify delivery. It says the platform should focus on requirements that are unique to the business and routinely integrate third-party capability providers.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) tells platform teams to build the thinnest viable platform layer over implementations from managed providers, to use open source frameworks for docs, templates, and compositions, and to staff the team for its domain and its number of customers. The [maturity model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md) adds the investment constraint: each higher level comes with greater requirements for funding and people's time, so reaching the highest level should not be a goal in itself. It also says no level is inherently good or bad. A level is contextual. For interfaces, it says the provisional level, where requests are still custom and often manual, can be particularly effective for teams at early stage companies and for platform efforts that have not yet written down a shared expectation.

**Lesson advice.** If teams are not yet repeating the same provisioning work, keep the platform as thin as a documented procedure and a managed service. Fund a thicker layer when you can name the repeated work and its cost. The maturity model says a higher level is not the goal by itself.

## Platform engineering, site reliability engineering, and DevOps

**Lesson advice.** Treat these three names as answers to different questions in the glossary entries below. Do not treat them as three titles for one team.

[DevOps](https://glossary.cncf.io/devops/index.md), in the Cloud Native Glossary, is a methodology in which teams own the entire process from application development to production operations. The glossary says it requires a complete shift in culture and processes, and that it goes beyond a set of technologies, and that groups working on small components decrease handoffs. Its "how it helps" section says one team owning the application lifecycle minimizes handoffs, and that the team is also responsible for how the code performs in production.

[Site reliability engineering](https://glossary.cncf.io/site-reliability-engineering/index.md), in the same glossary, combines operations and software engineering. The engineering is applied to infrastructure and operations problems. Site reliability engineers build systems to run applications rather than building product features. DevOps focuses on getting code to production, and site reliability engineering (SRE) ensures that the code running in production works properly. The capabilities it names for that work are performance monitoring, alerting, debugging, and troubleshooting. The help it describes is a system that measures and monitors infrastructure and application components, points to when, where, and how to fix a failure, and automates operational tasks.

[Platform engineering](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md), in the Platforms Working Group glossary, is the design, construction, operation, and evolution of a platform. The glossary distinguishes it from DevOps by the tangible product: DevOps practices can exist without a dedicated platform, and platform engineering scales those principles by delivering a platform for the organization. The [maturity model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md) describes the same relationship as an explicit form of the cooperation DevOps promised. Platform users, in the working-group glossary, include app developers, app operators, data scientists, commercial off-the-shelf (COTS) software operators, and information workers: whoever runs software on the platform, uses a platform capability, or needs insight into that use.

| Question | DevOps | Site reliability engineering | Platform engineering |
| --- | --- | --- | --- |
| Focus of the discipline | Owning the path from application development through production operations, and reducing handoffs | Building systems so the code running in production works, using monitoring, alerting, debugging, and troubleshooting | Designing, building, operating, and evolving the platform product |
| Primary actor named in the cited definition | The team that owns the path from application development through production operations | Site reliability engineers, who build systems to run applications rather than product features | The platform team, which builds and manages the platform |
| What the cited definition treats as the result | A shift in culture and processes, with one team owning the application lifecycle and how the code performs in production | Automated operational tasks and a system that points to when, where, and how to fix a failure | A tangible platform product for the organization |

**Lesson advice.** When an incident is open, use the row that matches the question in front of you. Unreliable production behavior is the SRE question in the glossary. A team that cannot find the supported way to request a capability is the platform question. A delivery process that still throws work over a handoff is the DevOps question. Do not assign all three questions to one roster entry unless the people involved have actually accepted each of those definitions.

## When not to thicken the platform

The [maturity model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md) says a maturity assessment's useful output is the list of improvements to work on next, not the level number. Martin Fowler, as quoted in the model, says the true outcome is the list of things to work on to improve, and that the current level is intermediate work used to find that list. Each higher level demands more funding and more of people's time. The model says the highest level should not be a goal in itself.

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md)'s challenges section says the first capabilities to enable are the frequently required, undifferentiated ones, and that a platform team may start with a limited number of engaged app teams. It also says leaders sometimes treat the platform as an infrastructure expense disconnected from their primary value streams, and that the team needs to show its effect on product and value stream teams.

The [maturity model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md)'s adoption aspect describes an early state in which product teams each maintain their own set of scripts or tools to deploy their applications, discover tools haphazardly through rumors and chance conversations, and have no organization-wide strategy for choosing backing services. A later adoption state is intrinsic pull: users choose the platform because it reduces cognitive load, not because a mandate or an incentive requires it. Between those, the model describes extrinsic push, including mandates that require the platform for production releases.

**Lesson advice.** Delay a dedicated platform group when you cannot name a repeated capability that several teams already rebuild. A wiki page that links to procedures for provisioning capabilities from providers is the white paper's small example of a platform. Add people and a product roadmap when the same request keeps arriving and the current path still depends on finding the person who remembers the steps.

**Hypothetical scenario:** An early-stage company has one shared pipeline, a wiki of cloud procedures, and a chat channel where everyone knows who owns the two services. A director proposes a quarter spent on a custom developer portal because a conference described one.

**Lesson advice.** The [maturity model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md)'s provisional interface level fits a team which has not yet written down shared expectations. The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md)'s thinnest layer fits a team whose providers already exist.

## Capability snapshot — as of 2026-12

The table below follows the capability list in the [CNCF Platforms White Paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md). Each row is one capability. The paper uses the third column to loosely relate that capability to example projects. Its header is "Example CNCF/CDF Projects."

**Lesson advice.** Verify a project's current documentation before you treat an example cell as a choice. The header lists example projects under a capability.

| Capability the paper names | What the paper says that capability does | Example projects the paper lists |
| --- | --- | --- |
| Web portals for provisioning and observing capabilities | Publish documentation, service catalogs, and project templates. Publish telemetry about systems and capabilities. | Backstage, Skooner, Ortelius |
| APIs for automatically provisioning capabilities | Structured formats for automatically creating, updating, deleting and observing capabilities. | Kubernetes, Crossplane, Operator Framework, Helm, KubeVela |
| Golden path templates and docs | Templated compositions of well-integrated code and capabilities for rapid project development. | ArtifactHub |
| Automation for building and testing products | Automate build and test of digital products and services. | Tekton, Jenkins, Buildpacks, ko, Carvel |
| Automation for delivering and verifying services | Automate and observe delivery of services. | Argo, Flux, Keptn, Flagger, OpenFeature |
| Development environments | Enable research and development of applications and systems. | Devfile, Nocalhost, Telepresence, DevSpace |
| Application observability | Instrument applications, gather and analyze telemetry, and publish info to stakeholders. | OpenTelemetry, Jaeger, Prometheus, Thanos, Fluentd, Grafana, OpenCost |
| Infrastructure services | Run application code, connect application components and persist data for applications. | Kubernetes, Kubevirt, Knative, WasmEdge, KEDA; CNI, Istio, Cilium, Envoy, Linkerd, CoreDNS; Rook, Longhorn, Etcd |
| Data services | Persist structured data for applications. | TiKV, Vitess, SchemaHero |
| Messaging and event services | Enable applications to communicate with each other asynchronously. | Strimzi, NATS, gRPC, Knative, Dapr |
| Identity and secret services | Ensure workloads have locators and secrets to use resources and capabilities. Enable services to identify themselves to other services. | Keycloak, Dex, External Secrets, SPIFFE/SPIRE, Teller, cert-manager |
| Security services | Observe runtime behavior and report or remediate anomalies. Verify that builds and artifacts do not contain vulnerabilities. Constrain activities on the platform per enterprise requirements, and notify or remediate aberrations. | Falco, In-toto, KubeArmor, OPA, Kyverno, Cloud Custodian |
| Artifact storage | Store, publish, and secure built artifacts for use in production. Cache and analyze third-party artifacts. Store source code. | ArtifactHub, Harbor, Distribution, Porter |

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) also says the platform should choose and prioritize capabilities with its users. A capability can have several features. Its observability example is metrics, traces, logs, and observation of cost and energy use.

## Measuring a platform

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) groups measures into user satisfaction and productivity, organizational efficiency, and product and feature delivery. In the first group it names active users and retention, Net Promoter Score or other satisfaction surveys, and developer-productivity metrics such as those in the SPACE framework. In the second it names the wait from request to fulfillment, the wait to build and deploy a new service to production, and the time for a new user to submit a first code change. In the third it names four measures from DORA, which it attributes to Google's DevOps Research and Assessment institute: deployment frequency, lead time for changes, time to restore service after a failure, and change failure rate.

The same [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) says platform teams should use the smallest viable effort to gather the feedback they need, and that simple surveys and analysis of user behavior may be most valuable initially.

## Patterns and anti-patterns

| Pattern or anti-pattern | Lesson advice |
| --- | --- |
| Start with one repeated capability | Choose pipelines, databases, or observability, which the white paper calls frequently required and undifferentiated. Ship the template and the docs for that path before you add another. The tradeoff is a narrower catalog until that first template is in use. |
| Attach the interface to user research | Use the paper's list: interviews, hackathons, issue trackers, surveys, and observation of usage. Put a product manager on the roadmap when the team can staff one. The tradeoff is waiting to hear from users, against a mandate the paper treats as a likely source of resistance. |
| Keep the path optional | State the graph-database rule in the paper's terms: a product team may provision and operate a capability the platform does not offer. If that limit is missing, the extra store has no named operator. |
| Prefer a thin layer over managed providers | Build the interface. Leave the backing service with a managed provider or an internal infrastructure team when that service already exists. The tradeoff is that the platform team spends its time on the interface, and a provider or an internal infrastructure team keeps operating the server. |
| A portal button that only opens a ticket | The white paper's self-service example returns a database locator and credentials from a tool or a form, with minimal manual intervention. A button that files a request for a person to finish later is still the maturity model's provisional, manual request. Label it as a manual request until the automation returns the result. |
| Mandating migration before anyone has succeeded with the path | The white paper says mandates without feedback meet resistance. The maturity model separates that extrinsic push from intrinsic pull, where users choose the platform because it reduces cognitive load. |
| Treating the top maturity level as the goal | The model says each higher level costs more funding and time, and that the useful output is the list of next improvements. |
| Copying a neighbor's scripts | The model's provisional adoption state is one in which product teams each maintain their own set of scripts or tools to deploy their applications. A golden path is the documented, tested pattern that replaces that private copy for the common case. |

## Decision framework

**Lesson advice.** Use the questions in this order when someone asks whether to buy, build, or wait.

1. Name the repeated work. The white paper's examples of a place to start include pipelines, databases, and observability. The tradeoff of a rare first store is a path the other teams do not share. If the pain is production behavior rather than the request path, the Cloud Native Glossary's site reliability engineering entry is the discipline that addresses monitoring, alerting, and debugging.
2. Name the interface you would add. A golden path, in the paper, is a template and documentation. Self-service, in the paper, returns the capability with minimal manual intervention. A portal, in the capability table, publishes documentation, a service catalog, and project templates. The tradeoff of a template that does not return the capability is a document a person still has to finish.
3. Name the maturity step and its cost. The model says a higher level needs more funding and more time, and that the highest level is not the goal. If a wiki page that links to procedures for provisioning capabilities from providers already covers the request, that is the paper's small example of a platform.
4. Name who implements the capability. The paper says the platform team should build a capability only when no managed provider and no internal infrastructure team already provides it. The tradeoff of building it anyway is a second team operating a server a provider already runs.

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Renaming the operations group "platform" while requests still wait on a person | Compare the request with the white paper's self-service example. If a person still fulfills it, say so. The tradeoff of the new name alone is the same wait with a new label. |
| Hiding every operational detail, including configuration and observation | The paper says to hide implementation complexity and still allow users to configure and observe certain services. The tradeoff of hiding those two is a user who cannot configure the service or observe it. |
| Substituting a portal visit count for the paper's measures | Report a measure the white paper names: active users or retention, a satisfaction survey such as Net Promoter Score, the wait from request to fulfillment, or one of the four delivery metrics it attributes to DORA. |
| Staffing one group to own reliability, the portal, and every delivery handoff | Use the three glossary questions in the comparison table. Split the work by the question, or record that one group has accepted more than one of those definitions. The tradeoff of one roster is that a production failure, a missing request path, and a delivery handoff get the same answer. |

## Worked example

**Hypothetical scenario:** The payments company in the opening has three waits. Each team edits its own delivery files. A database change waits on another group. People hunt for the dashboard and the on-call rotation.

| Wait in that company | What the white paper puts on the platform side | What stays off the platform team's list |
| --- | --- | --- |
| Delivery files each team edits | The white paper's golden path for that repeated delivery is a template and documentation. The route already includes [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) and [Module 1.3: CI/CD Pipelines](/prerequisites/modern-devops/module-1.3-cicd-pipelines/). | The product team still writes the service. |
| A database change that waits on another group | The white paper's self-service example returns a locator and credentials from a command-line tool or a portal form. The thin layer is what keeps that request consistent. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) is the previous lesson on this route. | The white paper says managed providers or an internal infrastructure team can maintain the database server. |
| The hunt for the dashboard | The white paper's observability capability publishes telemetry to stakeholders, and its web portal publishes documentation and telemetry about the service. [Module 1.4: Observability Fundamentals](/prerequisites/modern-devops/module-1.4-observability/) is the previous lesson on this route. | The product team does not operate the telemetry system. |

## Quiz

<details><summary>1. Production is failing for users, and developers also say the template for a new service is confusing. Which glossary discipline answers which complaint?</summary>

**Lesson advice.** Use the site reliability engineering entry for the production failure: site reliability engineering is about code in production working, through monitoring, alerting, debugging, and troubleshooting. Use the platform engineering entry for the confusing template: that discipline designs and evolves the platform, whose interfaces include templates and documentation. The two complaints can be open at the same time. They are not the same question.

</details>

<details><summary>2. A team published a project template and a README for one web service. Every new service still needs the person who wrote them in the room. Which level is that?</summary>

**Lesson advice.** A template and documentation are the white paper's golden path. The maturity model says that pattern may still need maintainer support, which is the paved-road level, not self-service. Self-service, in the same model, gives users autonomy and needs little maintainer support. Needing the author in the room means the path is still the level that needs the maintainer. Keep that help visible until a user can finish the common request alone.

</details>

<details><summary>3. A developer opens three tickets: a database, a DNS record, and an identity. What would the white paper's self-service attribute change?</summary>

**Lesson advice.** Make each standard request something the user can place and receive with minimal manual intervention. The paper's concrete example is a database: the user requests it and receives a locator and credentials from a command-line tool or a portal form. Apply that shape to the other two requests only where the platform already offers those capabilities. Where it does not, the optional-and-composable attribute says the product team may have to provision and operate the missing piece.

</details>

<details><summary>4. Adoption of a new path is low, and a director wants a migration mandate this quarter. What should happen first?</summary>

**Lesson advice.** Learn why users are not choosing the path before you rely on a mandate. The white paper says features released without feedback, or adoption that relies on top-down mandates, are almost certain to meet resistance. It lists user interviews, hackathons, issue trackers, surveys, and direct observation of usage as ways to learn requirements. The maturity model calls mandate-driven use extrinsic push, and it describes a later state in which users choose the platform because it reduces cognitive load.

</details>

<details><summary>5. After six months the team reports how many people opened the portal. A director asks whether to fund a second capability. Which measure should change that decision?</summary>

**Lesson advice.** Use a measure the white paper names. From user satisfaction, a survey such as Net Promoter Score, or active users and retention, can change whether to keep investing in the first path. From organizational efficiency, the wait from request to fulfillment can change whether the self-service shape is finished. From product delivery, one of the four DORA measures, such as lead time for changes, can change whether that path's delivery steps are the next investment. The paper also says to use the smallest viable effort, so a simple survey is enough to start.

</details>

<details><summary>6. During an outage, nobody can say who owns a service or where its dashboard is. Which platform capability does the white paper put that information in?</summary>

The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md)'s web-portal capability publishes documentation, service catalogs, and project templates, and it publishes telemetry about systems and capabilities. Its observability capability gathers telemetry and publishes it to stakeholders. Point at those two capabilities.

</details>

<details><summary>7. A team wants a data store the golden path does not include. What contract should the platform state?</summary>

**Lesson advice.** Use the white paper's optional-and-composable attribute. The product team may provision and operate the extra data store. The platform team should not describe that store as one of the capabilities it operates. If the same request becomes common, the paper's product attribute says to prioritize capabilities that many product teams need, which is the point at which the extra store could join the platform.

</details>

## Hands-On Exercise: Design one platform slice

**Hypothetical scenario:** You are the platform product lead at FinTech-Fast, a fictional company. Product teams repeatedly create similar services. Database requests wait on a central group. Infrastructure changes share one large state file, so locks are common. Production delivery still waits on a manual approval from a central operations group. Design the first slice only. Do not invent a tool the sources below do not describe. The tasks below use those waits. They do not add a second company.

### Task 1: Which question is which

FinTech-Fast has two waits: production delivery still needs a manual approval from a central operations group, and a database request waits on a central group. Name the glossary question each wait belongs to. If you would assign both to one group, say which definitions that group would have to accept.

<details><summary>Hint: where to look</summary>

Separate a handoff on the way to production from a request that has not returned. This scenario states those two. It does not state a failure users are hitting in production. Assign the two it states.

</details>

<details><summary>Match the waits to the questions</summary>

**Lesson advice.** The manual approval on production delivery is the DevOps question: a handoff on the path from application development to production operations. The database request that waits on a central group is the platform question: the user cannot yet obtain that capability through the platform. A production failure for users would be the site reliability question, and this scenario does not state one. Do not assign all three questions to one group unless that group has accepted each of those definitions.

</details>

### Task 2: What the portal has to publish

List what a person must be able to find for one fictional service, without inventing a catalog file format. Tie each item to a capability the white paper names.

<details><summary>Hint: which rows</summary>

The person needs three finds: where the service is published, where its telemetry is published, and how a workload gets a locator. Use one snapshot row for each find.

</details>

<details><summary>Portal contents the paper names</summary>

**Lesson advice.** The web-portal row says to publish documentation, a service catalog, and project templates, plus telemetry about systems and capabilities. The observability row says to publish telemetry to stakeholders. The identity row says workloads need locators and secrets to use resources and capabilities.

</details>

### Task 3: A feedback loop that is not only a survey

Name two ways, from the white paper's list, that the platform team will learn whether the slice helps. Say how a request gets onto the roadmap.

<details><summary>Hint: the list is already in the product section</summary>

A survey is only one way to learn what users need. Pick two ways, and name who carries those users onto the roadmap. Do not stop at the survey.

</details>

<details><summary>Ways the paper lists</summary>

**Lesson advice.** Pick two from user interviews, hackathons, issue trackers, surveys, and direct observation of usage. Let a product manager, if you have one, represent those users in the roadmap. The paper says features shipped without that feedback meet resistance. A survey alone is one item on the list, not the whole list.

</details>

### Task 4: Three measures for the first slice

Name one measure from each of the white paper's three measurement groups. Say what decision each measure would change.

<details><summary>Hint: three groups, one decision each</summary>

Leave a count of portal visits out of the answer. Pick one named measure from each of the three groups, and write the roadmap choice that measure would change.

</details>

<details><summary>One measure from each group</summary>

**Lesson advice.** From user satisfaction, use a survey the paper names, such as Net Promoter Score, or another satisfaction survey. That measure can change whether to keep investing in the first path. From organizational efficiency, use the wait from a database request to the locator and credentials. That wait can change whether the self-service shape is finished. From product delivery, use one of the four DORA measures the paper lists, such as lead time for changes. That lead time can change whether the path's delivery steps are the next investment. If a measure does not change a roadmap decision, drop it. The paper also says to use the smallest viable effort to gather feedback, and that simple surveys and analysis of user behavior may be most valuable initially, so do not block the slice on a large measurement program.

</details>

### Task 5: Thin layer or a portal built from nothing

FinTech-Fast can spend the next quarter on a developer portal written from scratch, or it can keep a thin interface over services it already buys and use an existing framework for docs and templates. Recommend one, and say what the team should still verify.

<details><summary>Hint: cost of a thicker layer</summary>

One option writes the portal from nothing. The other keeps a thin interface over services the company already pays for. Choose the option that leaves the backing server where it already is, and name what you would still check in that project's own documentation.

</details>

<details><summary>Compare the two options</summary>

**Lesson advice.** Prefer the thin layer. The white paper says to build the thinnest viable platform over managed providers, and to use open source frameworks for docs, templates, and compositions. Its capability table names Backstage as one example project for web portals, beside Skooner and Ortelius, under the header "Example CNCF/CDF Projects." Verify the chosen project's current documentation before you treat that example as the project to adopt. Build a capability yourselves only when no managed provider and no internal infrastructure team already provides it.

</details>

### Task 6: One golden path

Name one common service shape FinTech-Fast should support first. State what the platform gives that shape on day one: the template, the documentation, the request path for its data store, and the boundary of support. Stretch, if you finish: name one capability this slice will not operate.

<details><summary>Hint: template, documentation, and the database example</summary>

Choose the shape more than one team already repeats. State the template, the documentation, and how the database request returns a locator. Then name one store this slice will not operate.

</details>

<details><summary>One path that matches the white paper</summary>

**Lesson advice.** Pick the service shape the teams actually repeat. The white paper's starting examples are pipelines, databases, and observability, and its golden-path example is a template plus documentation for a web application, including build, scan, test, deploy, and observe. Offer a managed data store through the self-service shape: the user requests it and receives a locator and credentials. Write down the capabilities you will not operate. A product team may provision and operate a data store the platform does not offer, and the paper's example of that store is a graph database.

</details>

### Transfer: four platform decisions

These cases practise the boundary, the three questions, the investment decision, the golden path, and a named measure. For each case, write the failure and the next action before you open the feedback.

**A director wants the highest label.** A company's shared delivery aids are a wiki of procedures and one managed database service. A director wants the top of a maturity scale because that label sounds finished.

<details>
<summary>Evaluate the proposal</summary>

**Lesson advice.** The failure is treating the top level as the goal. The model says each higher level costs more funding and more time, and that the useful output is the list of next improvements. The white paper's wiki-page example is already a platform. The next action is to name one repeated request the wiki does not answer. Fund another layer for that request only.

</details>

**A button that files a ticket.** The portal's database button creates a ticket. A person on the platform team still creates the database the next day. The team calls this self-service.

<details>
<summary>What the button returns</summary>

**Lesson advice.** The failure is a portal button that only opens a ticket. The white paper's self-service example returns a locator and credentials from a tool or a form. A person who finishes the request the next day means the path is still the maturity model's provisional, manual request. The next action is to label it as a manual request until the automation returns the locator and credentials.

</details>

**A response that says ready.** A request returns the word "ready" and no locator, no credential path, and no dashboard. The platform team says hiding the infrastructure is the product.

<details>
<summary>Check what the response omits</summary>

**Lesson advice.** The failure is hiding configuration and observation along with the implementation. The white paper says to encapsulate implementation details, and it also says users should be able to configure and observe certain services. The database example returns a locator and credentials. The next action is to return those, plus a way to see the service, and to keep the backing implementation off the user's list of things to operate.

</details>

**Every team keeps a private script.** Two product teams provision the same kind of database with two copied scripts. Neither script is the one the central wiki describes. There is no shared template.

<details>
<summary>What replaces the private copy</summary>

**Lesson advice.** The failure is the maturity model's provisional adoption state: product teams each maintain their own set of scripts or tools to deploy their applications. The next action is one golden path for that database, in the white paper's sense of a template and documentation, offered as self-service when a user can receive the locator and credentials without finding the script's author. Leave unusual data stores on the escape hatch.

</details>

### Success Criteria

- [ ] Design a platform boundary that includes the interfaces the white paper names and leaves room for a capability the platform does not operate.
- [ ] Compare platform engineering, site reliability engineering, and DevOps by the glossary question each one answers.
- [ ] Evaluate FinTech-Fast's next investment using repeated requests, manual fulfillment, and the maturity model's cost of a higher level.
- [ ] Formulate one golden path as a template and documentation, with an explicit escape hatch.
- [ ] Measure the slice with one measure from each of the white paper's three groups.

## Sources

- [CNCF Platforms White Paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md), tag-app-delivery `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d`
- [CNCF Platform Engineering Maturity Model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md), same commit
- [CNCF Platforms Working Group glossary](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md), same commit
- [Cloud Native Glossary: Site Reliability Engineering](https://glossary.cncf.io/site-reliability-engineering/index.md)
- [Cloud Native Glossary: DevOps](https://glossary.cncf.io/devops/index.md)

## Next Module

[Module 1.6: Security Practices (DevSecOps)](/prerequisites/modern-devops/module-1.6-devsecops/)
