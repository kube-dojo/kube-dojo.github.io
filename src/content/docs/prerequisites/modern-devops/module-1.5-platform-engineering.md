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

## What You'll Be Able to Do

- **Design** an internal platform boundary that separates the interfaces a platform team manages, the implementations capability providers run, and the capabilities a product team may run itself.
- **Compare** platform engineering, site reliability engineering, and DevOps by the problem each one addresses.
- **Evaluate** whether a further platform investment is worth its cost, using repeated requests, manual fulfillment, and the levels of the CNCF Platform Engineering Maturity Model.
- **Formulate** a golden path for one common scenario: its template, documentation, request path, and support boundary.
- **Measure** a platform with measures that can change a roadmap decision, drawn from the groups the CNCF Platforms White Paper names.

## Why This Module Matters

**Hypothetical scenario:** A payments company has eight product teams. A security fix needs a one-line dependency bump in every service, and the change takes a week. Each team edits its own delivery files. One team waits on another group to change its database. Two teams spend a morning finding the right dashboard and on-call rotation. Every team owns its services, and most of that week went to infrastructure steps the feature developers repeat too rarely to learn well.

The [CNCF Platforms White Paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) starts from that kind of week. Flexible infrastructure services (compute, network and storage) and developer services (builds, tests, delivery and observability) gave product teams autonomy. They also gradually shifted responsibility for those supporting services onto the product teams, which now spend more time and cognitive energy on infrastructure and less time producing value for their organization. The paper's first reason to invest in a platform is to reduce that cognitive load on product teams. Its other reasons are reliability from experts dedicated to the shared capabilities, reuse of tools and knowledge across teams, governance of the capabilities and the processes around them, and productive use of public clouds and other managed services while the organization keeps control of the user experience.

Modules 1.1 to 1.4 covered infrastructure as code, GitOps, CI/CD pipelines, and observability. A platform is about how many teams can use practices like those without each team rebuilding them. It also costs funding and people's time, so the question running through this module is whether a piece of platform work removes enough repeated load to justify that cost.

## What an internal platform is

The [Platforms Working Group glossary](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md) defines a **platform** as a collection of capabilities, documentation, and tools that support developing, deploying, operating, or managing the delivery of products and services. It may include web portals, APIs, command-line tools (CLIs), protocol definitions, documentation, standards, and golden-path templates. Depending on its scope and audience, the same thing may be called a developer platform, an internal developer platform (IDP), a delivery platform, an app platform, or a cloud platform. A platform bought or adopted from outside the organization is often called a platform as a service (PaaS).

The white paper separates two jobs: a platform **provides** capabilities, but the platform team does not always **implement** them. Managed service providers or dedicated internal teams can maintain the backing implementations. The platform is the thinnest reasonable layer that keeps the experience consistent across those implementations and meets the organization's requirements. A very simple platform could be a wiki page that links to standard operating procedures for provisioning capabilities from providers.

The same paper says a platform team does not necessarily run compute, network, storage, or other services. An internal platform should rely on externally provided services as much as possible. A platform team should build and maintain its own capabilities only when managed providers or internal infrastructure teams do not offer them. What the platform team is most responsible for is the interfaces (GUI, CLI and API) and the user experience of the capabilities the platform makes available.

The glossary gives the two sides of that line their own names. A **platform capability** is what the platform provides: a user outcome, such as a single database or a test environment that includes a database. A **platform capability provider** is the group that develops and maintains a capability. It can be an external organization or an internal team, and in a smaller organization it is often the same people who build the rest of the platform. The glossary also observes that capabilities are often durable while providers and implementations change faster: an organization is unlikely to stop needing test environments, but it may move them from virtual machines to containers.

**Lesson advice.** Name each offering by its capability (a database, a test environment), not by the product that implements it today, since the glossary describes the capability as the part that is often durable.

```mermaid
flowchart LR
    U["Platform users<br>for example app developers,<br>data scientists, information workers"]
    subgraph P["Internal platform: interfaces the platform team manages"]
        W["Web portal"]
        A["APIs and CLIs"]
        G["Golden-path templates<br>and documentation"]
    end
    subgraph C["Capability providers: run the implementations"]
        M["Third parties, such as<br>cloud service providers"]
        I["Internal infrastructure teams"]
    end
    U --> W
    U --> A
    U --> G
    P --> C
```

This figure is the lesson's drawing of the relationship the white paper describes: platforms bridge from the underlying capability providers to platform users such as application developers. The users box lists platform users the glossary names. The boxes inside the other two layers are interface types and provider types the white paper names. They show where responsibility sits, not a required architecture.

**Pause and predict.** A portal page in your platform has a button that provisions an identity for an application. A cloud-hosted identity service issues the identity. The identity service's own team asks whether the platform team now operates their service. Before you open the feedback, write down which parts the platform team manages and which part it does not.

<details>
<summary>Where the boundary falls</summary>

The white paper uses this exact case. The platform team may manage the web page and an API. It does not manage the identity service's implementation, which stays with the provider. The platform team owns the interface for requesting an identity and the experience of using it. The provider owns running the service.

**Lesson advice.** Write that split on the portal page itself, next to the button that requests the identity.

</details>

## Reading the maturity model

Several sections below place a situation on the [Platform Engineering Maturity Model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md), a CNCF framework for reflecting on an organization's platform work and identifying opportunities for improvement. It describes five aspects, each with four levels:

| Aspect | The question it asks | 1. Provisional | 2. Operational | 3. Scalable | 4. Optimizing |
| --- | --- | --- | --- | --- | --- |
| Investment | How are staff and funds allocated to platform capabilities? | Voluntary or temporary | Dedicated team | As product | Enabled ecosystem |
| Adoption | Why and how do users discover and use internal platforms and platform capabilities? | Erratic | Extrinsic push | Intrinsic pull | Participatory |
| Interfaces | How do users interact with and consume platform capabilities? | Custom processes | Standard tooling | Self-service solutions | Integrated services |
| Operations | How are platforms and their capabilities planned, prioritized, developed and maintained? | By request | Centrally tracked | Centrally enabled | Managed services |
| Measurement | What is the process for gathering and incorporating feedback and learning? | Ad hoc | Consistent collection | Insights | Quantitative and qualitative |

The model says each aspect is meant to be evaluated and evolved independently, so one organization can sit at different levels in different rows. It also says no level is inherently good or bad, only contextual to the team's goals. When this lesson says "the second interface level", read across the Interfaces row: standard tooling.

## Platform as a product

The white paper's first attribute of a successful platform is **platform as a product**. A platform exists to serve the requirements of its users, and it should be designed and evolved from those requirements, like other software products. It should provide the capabilities that support the most common use cases across product teams, and prioritize them over capabilities that only one team uses.

That changes who sits on the team. The glossary's **platform team** is the people responsible for building and managing the platform. It includes **platform engineers**, who build the tools and capabilities, and it may include a dedicated **platform product manager**, who focuses on internal customer needs while supporting the organization's broader goals. As the platform evolves, roles such as operators, QA analysts, UI/UX designers, technical writers, and developer advocates may join.

The white paper gives a platform team three jobs: research user requirements and plan a feature roadmap; market and advocate for the platform; and manage and develop the interfaces for using and observing capabilities, including portals, APIs, documentation, templates, and CLI tools. Its ways to learn about user requirements are user interviews, interactive hackathons, issue trackers and surveys, and direct observation of usage through observability tools.

Renaming a team does not make that change. The maturity model describes, at its second investment level, a dedicated team that may be called DevOps, Engineering Enablement, Developer Experience, Shared Tools, a Centre of Excellence, or even Platform. Such teams often focus on reactive technical requirements, and their people rarely have the time or experience with customer research to validate their designs. At the model's next level, investment is made "as product": the team staffs roles such as product management and user experience, publicizes a roadmap, and treats feature removal as part of keeping a well-supported, well-used set of capabilities.

The white paper also warns that platform teams which release features without feedback, or which rely on top-down mandates for adoption, are almost certain to meet resistance and resentment from their users. Its counter is to include product managers from the start, to share roadmaps, gather feedback, and represent the needs of platform users. The maturity model's mandate example is an organization that instructs every team to use one standard deployment tool. Some teams struggle because their needs are not met by the new process, and they do not understand it or are not allowed to extend it.

**Lesson advice.** When a path has low adoption, find out why before anyone mandates it. Interview a few teams that chose not to use it, and watch one of them try.

## Golden paths and self-service

The white paper describes a reusable supply chain workflow for building, scanning, testing, deploying, and observing a web application. Offered with an initial project template and documentation, such a workflow forms a bundle often described as a **golden path**. The maturity model places "paved roads" and "golden paths" at its second interface level, standard tooling: documentation and templates that define how to provision and manage typical capabilities using compliant and tested patterns.

The model is plain about what a path at that level does not yet do. At standard tooling, some users are able to use the path on their own, but it often still requires deep domain expertise, so support from its maintainers remains vital. Teams that deviate from the path quickly find few customization options, because the work went into building a single option. Teams may also take a template, customize it, and then be unable to merge in later changes from the central team, so implementations drift.

**Lesson advice.** Design the path for the changes that come after day one. Decide which parts of a generated project a team may edit, and plan how a later fix reaches projects already created from the template. The maturity model's third operations level expects upgrade processes that are documented and consistent, with tooling and support from the provider when it does not manage an upgrade itself.

A path becomes **self-service** when users can request and receive a capability autonomously and automatically, on demand, with minimal manual intervention. The white paper's example is a user who requests a database and receives its locator and credentials by running a command-line tool or filling out a form on a web portal. The maturity model's third interface level, self-service solutions, describes solutions that give users autonomy and require little support from maintainers, with consistent interfaces so the experience carries from one capability to another. Its example is an API that abstracts the creation and maintenance of databases and gives users what they need to use the database, such as a connection string, a location for secret data, and a dashboard with observability data.

Self-service has limits the model names. A solution may be easy to create but offer less usability for its day-2 management. A narrow path of available solutions can leave users with unique requirements unsure how to proceed.

**Pause and predict.** A portal has a "New database" button. Clicking it files a ticket, and a person on the platform team creates the database the next day. The team calls this self-service. Is it, and what would have to change?

<details>
<summary>What the button returns</summary>

It is not self-service yet. The white paper's self-service attribute is about receiving the capability, not only requesting it: the user receives the database's locator and credentials with minimal manual intervention. Here the request is easy to place, but fulfillment still waits on a person.

**Lesson advice.** Until the automation returns the result, label the button as a request form that a person fulfills. Then automate the request path for the most common database size first.

</details>

### The shape of a good abstraction

The white paper's attribute **reduced cognitive load for users** sets the rule for what to hide. A platform should encapsulate implementation details and hide any complexity that comes from its own architecture. For example, a platform might delegate a service to a cloud provider without exposing users to that detail. At the same time, the platform should allow users to configure and observe certain services as needed. Users must not be responsible for operating the services the platform offers: they may need a database, but they should not have to manage the database server.

**Lesson advice.** Test an abstraction with three questions before you ship it. Can users say what they need without naming the implementation? Does the response give them what they need to use and watch the capability, such as the connection string, secret location, and dashboard in the maturity model's example? Is anything left that users would have to operate? A response that hides the dashboard fails the second question as clearly as a response that hands users a server fails the third.

### Optional paths and the escape hatch

The white paper's attribute **optional and composable** keeps the platform from becoming an impediment. Product teams should be able to use only parts of the platform's offerings, and to provide and manage their own capabilities outside the platform when necessary. Its example: if the platform does not provide a graph database and a product needs one, the product team should be able to provision and operate a graph database themselves. At the maturity model's highest operations level, providers take on most maintenance under a clear contract, a "shared responsibility model" that describes what users are responsible for, so that both sides can operate mostly autonomously.

**Lesson advice.** Publish the escape hatch next to the golden path, as a contract: which capabilities the platform offers, and that a team which brings its own capability also operates it. When several teams bring the same capability, treat that as a roadmap signal, because the white paper's product attribute prioritizes capabilities that many teams need.

## Cognitive load and the thinnest viable platform

The glossary defines **cognitive load** as a quantification of the mental costs to users before they can benefit from a platform capability. It names three types. Germane load is job-specific problem solving. Intrinsic load is onboarding of new information or processes to complete the task. Extraneous load is distractions from the focused task. Organizations are healthiest, the glossary says, when platforms let users focus on germane load while simplifying intrinsic load and minimizing extraneous load.

**Lesson advice.** Map the three loads onto one real task before you design for it. For a developer adding a database to a checkout service, the germane load is the data model and the checkout logic. The intrinsic load is learning the organization's way to request a database and read its dashboard, which the path should make short. The extraneous load is the rest: finding which team to ask, which form is current, and where the credentials went.

The maturity model describes that extraneous load at its first interface level: requests that look simple become complex because users have to find out the right process to follow, and knowledge of how to request a solution passes from person to person.

The **thinnest viable platform (TVP)**, in the glossary, is a concept first defined in the book *Team Topologies* by Matthew Skelton and Manuel Pais. It asks organizations to strike a careful balance and keep the platform small yet effective, so it can accelerate and simplify delivery for the teams building on it. It encourages platforms to focus on the unique requirements of the business and to routinely integrate third-party capability providers, which can reduce the complexity and operational cost of the platform. The glossary adds that maturing platforms benefit from keeping abstractions over their providers, to discourage lock-in and keep driving towards a thinnest viable platform.

A platform team carries cognitive load of its own, and the white paper says that load grows with the number and diversity of users and teams it supports. Its ways to reduce that load are to build the thinnest viable platform layer over implementations from managed providers, to use open source frameworks and toolkits for docs, templates, and compositions, and to staff the platform team appropriately for its domain and number of customers.

## Platform engineering, site reliability engineering, and DevOps

The Cloud Native Glossary notes similarities between DevOps and SRE, and the Platforms Working Group glossary describes platform engineering as one way to scale DevOps. Their definitions still answer different questions.

[DevOps](https://glossary.cncf.io/devops/index.md), in the Cloud Native Glossary, is a methodology in which teams own the entire process from application development to production operations. It goes beyond implementing a set of technologies and requires a complete shift in culture and processes. The problem it addresses is work fragmented across groups, where each handoff puts work in a queue for the next team and lead times grow. Having one team own the whole application lifecycle minimizes handoffs, and that team is also responsible for how its code performs in production.

[Site reliability engineering (SRE)](https://glossary.cncf.io/site-reliability-engineering/index.md), in the same glossary, combines operations and software engineering, applying the engineering to infrastructure and operations problems. Site reliability engineers build systems to run applications instead of building product features. The glossary contrasts the two: DevOps focuses on getting code to production, while SRE ensures that code running in production works properly. Running applications reliably, the glossary says, requires capabilities from performance monitoring and alerting to debugging and troubleshooting.

**Platform engineering**, in the Platforms Working Group glossary, is the design, construction, operation, and evolution of a platform. That working-group glossary's own DevOps entry says DevOps practices can be implemented without a dedicated platform, and that platform engineering can be viewed as a way to scale DevOps principles by delivering a platform that serves the whole organization. What distinguishes platform engineering is its focus on building a tangible product: the platform itself.

| Question | DevOps | Site reliability engineering | Platform engineering |
| --- | --- | --- | --- |
| What problem does it address? | Work fragmented across groups, with handoffs and queues between them | Applications that must keep working in production | Product teams carrying infrastructure work that many teams repeat |
| Who does the work in its definition? | A team that owns the application from development to production operations | Site reliability engineers, who build systems to run applications | A platform team, which builds and manages the platform |
| What does it produce? | A change in culture and processes, with one team owning the lifecycle | Systems that monitor production and point engineers to when, where, and how to fix a failure | A platform: a product for internal users |

**Lesson advice.** When a problem lands, ask which question it is before you assign it. Users seeing errors in production is the reliability question. A team that cannot find the supported way to request a capability, or cannot find who owns a service, is the platform question. A release that waits in a queue between two groups is the DevOps question. If one person answers all three, still name which question each piece of work answers.

## When not to build, or thicken, a platform

The maturity model is explicit about cost. Each additional level of maturity comes with greater requirements for funding and people's time, so reaching the highest level should not be a goal in itself. The model quotes Martin Fowler: "The true outcome of a maturity model assessment isn't what level you are at but the list of things you need to work on to improve."

Most of the work comes after launch. The model says most of the work to provide a capability is spent after its initial release: on seamless upgrades, new and improved features, operational support, and end-user enablement and education. At its first operations level, capabilities built on request are generally out of date and awaiting updates.

A lower level can be the right choice. The model's first interface level, custom processes, is appropriate when a company has not yet identified and documented its expectations. It can be particularly effective for teams at early stage companies or platform efforts, because those teams can evolve processes to their needs, deliver more quickly, and pay the price of standardization only when it becomes necessary.

When a platform is worth starting, the white paper suggests starting small. Capabilities that are frequently required and undifferentiated, like pipelines, databases, and observability, may be a good place to start. A platform team may also focus first on a limited number of engaged and skillful application teams, whose detailed feedback improves the first experiences and whose people help champion the platform to later adopters. Many enterprise leaders see IT infrastructure as an expense disconnected from their primary value streams, so in a large enterprise the platform team needs leadership support and has to demonstrate its direct impact on product and value stream teams.

**Lesson advice.** Look for these signals before you fund a dedicated platform group, and wait while none of them is true:

- Several product teams repeat the same provisioning or delivery work, each with its own scripts. The maturity model's first adoption level describes product teams that each maintain their own scripts or tools to deploy their applications, and that discover tools through rumors and chance conversations.
- A routine request depends on one person who remembers the steps. The model's first investment level gives the example of an employee seen as the test environment expert, whose solution has no maintenance and no shared understanding of how to triage a broken environment.
- Standard requests wait on manual steps that a provider could automate.

**Hypothetical scenario:** An early-stage company has twelve engineers, one product, and two services. Its database and storage are managed cloud services. Every team deploys through the same shared pipeline, and no team keeps its own deployment or provisioning scripts. A wiki page links to the procedures for provisioning the managed services through the cloud provider's own self-service console, which creates each one in a few minutes, so no standard request waits on a manual step and no step depends on one person who remembers it. The company has not yet written down shared expectations for how engineers request a capability. A chat channel shows who owns each service. A director proposes spending a quarter on a custom developer portal.

**Lesson advice.** None of the signals above is true yet. The wiki of procedures already matches the white paper's very simple example of a platform, and the maturity model's custom-process level suits a company that has not documented shared expectations. Keep the managed services and the wiki, and revisit the decision when a repeated request appears.

## Capability snapshot from the white paper, retrieved 2026-12

The table keeps the white paper's organization by capability, which fits the glossary's point that capabilities last longer than their providers. Each row is a capability domain from the [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md) at commit `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d`. The third column is the paper's own column, headed "Example CNCF/CDF Projects", which it says loosely relates each capability to existing projects.

**Lesson advice.** Treat the project cells as examples, not recommendations, and check a project's current documentation and status before you rely on one. The paper itself says a platform team should choose and prioritize its capabilities together with its users.

| Capability | What the capability does | Example CNCF/CDF projects |
| --- | --- | --- |
| Web portals for provisioning and observing capabilities | Publish documentation, service catalogs, and project templates. Publish telemetry about systems and capabilities. | Backstage, Skooner, Ortelius |
| APIs for automatically provisioning capabilities | Structured formats for automatically creating, updating, deleting and observing capabilities. | Kubernetes, Crossplane, Operator Framework, Helm, KubeVela |
| Golden path templates and docs | Templated compositions of well-integrated code and capabilities for rapid project development. | ArtifactHub |
| Automation for building and testing products | Automate build and test of digital products and services. | Tekton, Jenkins, Buildpacks, ko, Carvel |
| Automation for delivering and verifying services | Automate and observe delivery of services. | Argo, Flux, Keptn, Flagger, OpenFeature |
| Development environments | Enable research and development of applications and systems. | Devfile, Nocalhost, Telepresence, DevSpace |
| Application observability | Instrument applications, gather and analyze telemetry and publish info to stakeholders. | OpenTelemetry, Jaeger, Prometheus, Thanos, Fluentd, Grafana, OpenCost |
| Infrastructure services | Run application code, connect application components and persist data for applications. | Kubernetes, Kubevirt, Knative, WasmEdge, KEDA; CNI, Istio, Cilium, Envoy, Linkerd, CoreDNS; Rook, Longhorn, Etcd |
| Data services | Persist structured data for applications. | TiKV, Vitess, SchemaHero |
| Messaging and event services | Enable applications to communicate with each other asynchronously. | Strimzi, NATS, gRPC, Knative, Dapr |
| Identity and secret services | Ensure workloads have locators and secrets to use resources and capabilities. Enable services to identify themselves to other services. | Keycloak, Dex, External Secrets, SPIFFE/SPIRE, Teller, cert-manager |
| Security services | Observe runtime behavior and report or remediate anomalies. Verify builds and artifacts don't contain vulnerabilities. Constrain activities on the platform per enterprise requirements, and notify or remediate aberrations. | Falco, In-toto, KubeArmor, OPA, Kyverno, Cloud Custodian |
| Artifact storage | Store, publish and secure built artifacts for use in production. Cache and analyze third-party artifacts. Store source code. | ArtifactHub, Harbor, Distribution, Porter |

## Worked example: a service catalog entry

Knowing what exists, and who owns it, is a platform capability in its own right. In the white paper's capability list, web portals publish service catalogs alongside documentation and project templates. At the maturity model's second operations level, "centrally tracked", responsibility and ownership are documented for each service and function, and a central team provides a register of the shared services available across the organization.

To make that concrete, this example uses the [descriptor format of Backstage](https://raw.githubusercontent.com/backstage/backstage/24318cb168066c7db4a7b4ba28a699a4d5ad651e/docs/features/software-catalog/descriptor-format.md), one of the portal projects in the snapshot above. The field names below are Backstage's own. Descriptor files describe catalog entities in YAML, and the Backstage documentation recommends naming them `catalog-info.yaml`.

```yaml
# Lesson example adapted from the Backstage descriptor format.
# The service, team, system, and URL are fictional.
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: payment-routing
  description: Routes card payments to the external gateway
  links:
    - url: https://dashboards.example.com/payment-routing
      title: Service dashboard
      icon: dashboard
spec:
  type: service
  lifecycle: production
  owner: checkout-team
  system: payments
  dependsOn:
    - resource:default/payments-db
```

What each field records:

- `kind: Component` describes a software component, typically linked to the source code that makes it up. A `service` type is a backend service, typically exposing an API.
- `spec.owner` names the single entity, commonly a team, that bears ultimate responsibility for the component and is the point of contact if something goes wrong or a feature is requested. The descriptor-format page says the field is mainly for display, and is not meant to be used by automated processes to assign authorization in runtime systems.
- `spec.lifecycle` records the component's lifecycle state. The well-known values are `experimental`, `production`, and `deprecated`.
- `spec.system` names the system the component belongs to, and `spec.dependsOn` lists the components and resources it depends on. A Resource entity describes infrastructure a system needs to operate, such as a database. In `resource:default/payments-db`, `default` is the namespace an entity has when none is specified.
- `links` holds external hyperlinks related to the entity, such as an admin dashboard.

**Lesson advice.** Keep the descriptor in the service's own repository, beside the code it describes. Put it in the golden-path template, and register it with the catalog when the template publishes a new repository: the Template example on the descriptor-format page publishes the repository and then registers its catalog file.

## Measuring a platform

The white paper says platform teams should continuously gather user feedback and measure user activity, but with the smallest viable effort; simple surveys and analysis of user behavior may be most valuable at first. It groups useful measures into three categories:

| Group | Example measures the white paper names | Lesson advice: a decision the measure can change |
| --- | --- | --- |
| User satisfaction and productivity | Active users and retention; Net Promoter Score (NPS) or other satisfaction surveys; developer productivity metrics such as those in the SPACE framework | Active use and retention: whether teams keep returning to a path, and so whether to keep investing in it, but not why some leave. A low survey score flags a problem without locating it; follow it with interviews, one of the white paper's ways to learn what users need. |
| Organizational efficiency | Latency from request to fulfillment of a capability such as a database or test environment; latency to build and deploy a brand new service into production; time for a new user to submit a first code change | Whether requests take long enough to investigate. The total does not say which step waits, so look at the request's steps before you choose what to automate. A short wait alone does not show self-service; that needs standard requests to complete without an operator. |
| Product and feature delivery | The four metrics the paper attributes to the DevOps Research and Assessment (DORA) institute at Google: deployment frequency, lead time for changes, time to restore services after failure, and change failure rate | Whether delivery on the path is improving. The number does not say which step slows it; a flat or worsening number is the cue to examine the path's delivery steps |

The paper adds that the ultimate measure of a platform's success is the success of the organization's products and applications.

The maturity model warns about two ways measurement fails. At its first measurement level, survey questions change between runs, which negates the ability to track progress, and user participation is hard to secure because users believe their feedback is not considered. At its highest level, the organization is familiar with Goodhart's Law: "When a measure becomes a target, it ceases to be a good measure."

**Lesson advice.** Before you add a measure, write down the roadmap decision it could change. Keep survey questions the same between runs. If a number becomes a target, pair it with a second measure from another group. The maturity model's highest measurement level holds that measuring from multiple angles gives a more holistic picture.

## Decision framework

**Lesson advice.** Use this flow when someone asks whether to buy, build, or wait. It is this lesson's summary of the sections above, not a published model.

```mermaid
flowchart TD
    Q1{"Do users see the problem<br>in production behaviour?"}
    Q1 -->|yes| R["Reliability work:<br>monitoring, alerting, debugging"]
    Q1 -->|no| Q2{"Do several teams repeat<br>the same request or setup?"}
    Q2 -->|no| Q5{"Does a provider or an internal team<br>already run the capability?"}
    Q5 -->|yes| T["Stay thin: a documented procedure<br>over that provider's service"]
    Q5 -->|no| E["Escape hatch: the team that needs it<br>provisions and operates it itself"]
    Q2 -->|yes| Q3{"Does a provider or an internal team<br>already run the capability?"}
    Q3 -->|yes| I["Build the interface: template,<br>documentation, self-service request"]
    Q3 -->|no| Q4{"Is the capability required,<br>and worth its ongoing upkeep?"}
    Q4 -->|yes| B["Build the capability as well,<br>and budget for its upkeep"]
    Q4 -->|no| W["Wait: keep the current workaround<br>and revisit when the need grows"]
```

The first question separates the SRE question from the platform question. The second applies the maturity model's warning that each higher level costs more funding and time. The provider question, asked on both branches, applies the white paper's rule that platform teams should consider building their own capabilities only when a required capability is not available from a managed provider or an internal infrastructure team. On the branch where few teams need the capability and no provider runs it, the white paper's optional-and-composable attribute lets the product team provision and operate it themselves. The last question applies the maturity model's advice to consider whether the benefit is worth the required investment, and its point that most of the work to provide a capability comes after its initial release.

## Did You Know?

- The Platform Engineering Maturity Model was created after the Platforms White Paper was originally published, and the white paper's text points readers to it.
- The white paper's example of meeting users where they are is one capability, deploying an application, offered three ways: developers might use it from an IDE, testers from a command-line tool, and a product owner from a web portal.
- In the Platforms Working Group glossary, platform users can include other platform engineers who create higher-level platform services on top of lower-level capabilities.

## Common Mistakes

| Mistake | What goes wrong | Better move |
| --- | --- | --- |
| Renaming the operations group "platform" | The maturity model's dedicated-team level lists names such as DevOps, Shared Tools, or Platform for teams that focus on reactive requirements and rarely have time for customer research. | **Lesson advice.** Change the work, not the name: staff product management, publish a roadmap, and research users. |
| A portal button that only files a ticket | The white paper's self-service attribute means users receive the capability with minimal manual intervention. | **Lesson advice.** Label it a request form until automation returns the result. |
| Hiding everything, including configuration and observation | The white paper says to hide implementation complexity while still letting users configure and observe certain services. | **Lesson advice.** Return what users need to use and observe the capability, such as the connection string, secret location, and dashboard in the maturity model's database example. |
| Mandating migration before the path works for users | The white paper says top-down mandates are almost certain to meet resistance and resentment. | **Lesson advice.** Interview and observe the teams that avoid the path, then fix what they find. |
| Treating the top maturity level as the goal | The maturity model says each higher level needs more funding and people's time. | **Lesson advice.** Use an assessment to list the next improvements, as the model's Fowler quote suggests. |
| Budgeting only for the launch | The maturity model says most of the work to provide a capability comes after its initial release. | **Lesson advice.** Fund upgrades, support, and documentation for every capability you add. |
| One group answering reliability, the portal, and every handoff | The glossary entries for SRE, platform engineering, and DevOps describe different problems. | **Lesson advice.** Name which question each piece of work answers before you assign it. |

## Quiz

<details><summary>1. Users are seeing checkout errors in production. In the same week, developers complain that the template for a new service is confusing. Which discipline's question is each complaint, and how should each one be routed?</summary>

The checkout errors are the site reliability question: the glossary's SRE entry is about code running in production working properly, through monitoring, alerting, debugging, and troubleshooting. The confusing template is the platform question: platform engineering designs and evolves the platform, and the white paper lists templates and documentation among the interfaces a platform team manages.

**Lesson advice.** Route each complaint to the group that answers its question. If one group takes both, label each one with its question.

</details>

<details><summary>2. A team published a project template and a README for web services. New services now start from the template, but each one still needs the template's author on a call. Which maturity-model interface level does this describe?</summary>

It is the second interface level, standard tooling. The model describes paved roads and golden paths as documentation and templates, and says that some users can use them alone but they often still require deep domain expertise, so maintainer support remains vital. That is exactly the author on the call. The third interface level, self-service solutions, is the next one: users have autonomy and need little support from maintainers.

**Lesson advice.** Find the step that needs the author, and either document it well enough or automate it, before you call the path self-service.

</details>

<details><summary>3. A recommendation team needs a graph database. The platform does not offer one. The team asks the platform team to "just add it" this sprint. What should the platform's contract say?</summary>

The white paper's optional-and-composable attribute covers this exact case: if the platform does not provide a graph database and a product needs one, the product team should be able to provision and operate it themselves.

**Lesson advice.** Let the team proceed on the escape hatch, and say plainly that the team operates the database. Record the request. If several teams ask for the same capability, the product attribute's priority on common use cases makes it a candidate for the roadmap.

</details>

<details><summary>4. Three of a company's six product teams each keep their own deployment scripts. No standard request waits on a person, and no routine work depends on one expert. Leadership will fund one thing this quarter: a developer portal, or a golden path for deployment. Which would you fund, and why?</summary>

**Lesson advice.** Fund the golden path for deployment. Only one of the signals from "When not to build, or thicken, a platform" is true, and it is repeated deployment work, which a template and its documentation address directly. A portal adds another interface, but by itself it does not replace the copied scripts.

The maturity model's first adoption level describes product teams that each maintain their own set of scripts or tools to deploy their applications. The white paper describes a golden path as a workflow offered with an initial project template and documentation.

</details>

<details><summary>5. Six months after launch, the platform team reports how many people opened the portal. A director must decide whether to fund a second golden path. Which measures would change that decision, and why is the visit count weak?</summary>

**Lesson advice.** Use measures from the white paper's groups, each for its own question. Active users and retention of the first path show whether teams keep returning to it, though not why some stop. A satisfaction survey such as NPS shows how users rate it, which is a different question: a good score can sit beside falling use, and a low score does not say what to fix. The latency from request to fulfillment shows whether requests take too long, but not which step they wait in. A DORA metric such as lead time for changes shows whether delivery improved, but not which step changed it. A visit count says people arrived, not that the path saved them work. If the visit count becomes a target, the maturity model's reference to Goodhart's Law applies: a measure that becomes a target stops being a good measure.

</details>

<details><summary>6. During an incident, nobody can say who owns a payment service or where its dashboard is. Which platform capability records both answers, and which descriptor fields in the worked example hold them?</summary>

The web-portal capability, which in the white paper's table publishes service catalogs and documentation. In the Backstage descriptor format, `spec.owner` names the team that is the point of contact if something goes wrong, and `links` can hold a link to a dashboard.

**Lesson advice.** Put the descriptor in the golden-path template, register it with the catalog when the template publishes a new repository, and keep it in the service's repository beside the code.

</details>

<details><summary>7. Adoption of a new path is low, and a director wants to mandate it this quarter. What should happen first, and what does the maturity model's mandate example show?</summary>

**Lesson advice.** Learn why teams are not choosing the path first.

The white paper's ways to learn requirements are user interviews, hackathons, issue trackers and surveys, and observation of usage. The maturity model's mandate example is a standard deployment tool that some teams struggle with, because their needs are not met by the new process and they do not understand it or are not allowed to extend it.

**Lesson advice.** A mandate can raise usage, but in the model's example the teams whose needs the new process does not meet still find it difficult. Fix what the interviews find, then decide whether a mandate is still needed.

</details>

## Hands-On Exercise: Design one platform slice

**Hypothetical scenario:** You are the platform product lead at FinTech-Fast, a fictional company with eight product teams. You have one quarter and three engineers. These are the four waits teams complain about:

1. New services start by copying a neighbouring team's delivery files, and the copies have drifted apart.
2. Database requests go to a central database group by ticket and take several days.
3. Every production deployment waits for a manual approval from a central operations group.
4. Checkout has had three latency incidents this month. In each one, the on-call engineer spent the first part of the incident finding the owning team and its dashboard.

Design the first slice of FinTech-Fast's platform, not the whole platform. For each task, write your answer first, then open the hints one at a time only if you need them.

### Task 1: Sort the waits by question

Name the discipline question each wait belongs to: DevOps, site reliability engineering, or platform engineering. One wait contains two questions. Find it and split it.

<details><summary>Hint 1: where to look</summary>

Use the comparison table: a handoff between groups, a production behaviour problem, and a capability that users cannot obtain or find.

</details>

<details><summary>Hint 2: a common mistake</summary>

**Lesson advice.** Do not file the incident wait only under reliability. Ask what the on-call engineer was doing during the delay, and which capability records the information the engineer was looking for.

</details>

<details><summary>Check your sorting</summary>

**Lesson advice.** Waits 1 and 2 are platform questions: product teams lack a supported, repeatable way to start a service and to obtain a database. Wait 3 is a DevOps question: work queues for another group on the path from development to production. Wait 4 holds two questions. The latency itself is a reliability question for SRE. The time spent finding the owner and dashboard is a platform question: a service catalog is the capability that records both.

</details>

### Task 2: Draw the boundary for the database

For the database capability, write three lists: what the platform team manages, what a capability provider runs, and what a product team still does itself. Then name one database the slice will not offer.

<details><summary>Hint 1: where to look</summary>

Reread the identity example in "What an internal platform is" and the white paper's rule about operating services in "The shape of a good abstraction."

</details>

<details><summary>Hint 2: a common mistake</summary>

**Lesson advice.** Do not put "run the database servers" on the platform team's list by default. Ask whether a managed provider or an internal infrastructure team could run them instead.

</details>

<details><summary>Check your boundary</summary>

**Lesson advice.** The platform team manages the request interface (a form, a CLI, or an API), the documentation, and the response format. A managed provider or the existing database group runs the database servers; the white paper says users should not have to manage the database server, and platform teams should build their own capabilities only when no provider offers them. This answer leaves the schema, the queries, and the data with the product team; that split is a choice for this exercise, not a rule from the white paper. A database the slice does not offer, such as a graph database, sits on the escape hatch: a team may provision and operate it itself.

</details>

### Task 3: One golden path

Choose one service shape that FinTech-Fast's teams repeat. State what the platform gives it on day one: the template, the documentation, the database request and what it returns, and the support boundary. Then say how a later fix to the template's delivery steps reaches services already created from it.

<details><summary>Hint 1: where to look</summary>

Use the white paper's golden-path example, its self-service database example, and the maturity model's API example that returns a connection string, a secret location, and a dashboard.

</details>

<details><summary>Hint 2: a common mistake</summary>

**Lesson advice.** Do not stop at the template. The maturity model warns that teams customize templates and then cannot merge later changes from the central team.

</details>

<details><summary>Check your path</summary>

**Lesson advice.** Pick the shape most teams already build, such as a web service with one relational database. Day one gives: a template that sets up the build, scan, test, deploy, and observe workflow; documentation for the path and its limits; a database request that returns a connection string, the location of its credentials, and a dashboard without a ticket; and a written escape hatch for anything else. For later fixes, say which files teams own and which the platform team updates, and publish a documented upgrade process, with tooling and support, for applying a fix to services already created from the template.

</details>

### Task 4: A catalog entry

Write a descriptor for one fictional FinTech-Fast service in the Backstage format from the worked example. It must record what wait 4 was missing: who owns the service, and where its dashboard is. Add the database it depends on.

<details><summary>Hint 1: where to look</summary>

The worked example's field list names the fields for the owner, the dependencies, and external links.

</details>

<details><summary>Hint 2: a common mistake</summary>

**Lesson advice.** Do not name a person as the owner, or use the owner field to grant access. The descriptor-format page describes the owner as a singular entity, commonly a team, and says the field is not meant for assigning authorization.

</details>

<details><summary>Check your entry</summary>

```yaml
# Lesson example adapted from the Backstage descriptor format.
# The service, team, system, and URL are fictional.
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: checkout-api
  description: Accepts orders and starts payment
  links:
    - url: https://dashboards.example.com/checkout-api
      title: Service dashboard
      icon: dashboard
spec:
  type: service
  lifecycle: production
  owner: checkout-team
  system: checkout
  dependsOn:
    - resource:default/checkout-db
```

**Lesson advice.** Compare yours field by field. The owner is a team, the dashboard is a link, and the database is a resource the component depends on. If your golden path creates this file, every new service starts with an owner and a dashboard link.

</details>

### Task 5: Thin layer or a portal from scratch

FinTech-Fast's three engineers could spend the quarter writing a developer portal from scratch, or keep a thin interface over services the company already uses and adopt an existing open source framework for docs and templates. Recommend one, say what the quarter should deliver instead, and name what you would check before adopting a framework.

<details><summary>Hint 1: where to look</summary>

The white paper's ways to reduce a platform team's load, and the maturity model's point about when most of the work to provide a capability happens.

</details>

<details><summary>Hint 2: a common mistake</summary>

**Lesson advice.** Do not treat the portal as the platform. Ask which of the four waits a portal alone would remove.

</details>

<details><summary>Check your recommendation</summary>

**Lesson advice.** Prefer the thin layer. The white paper's ways to reduce a platform team's load are to build the thinnest viable layer over managed providers and to use open source frameworks for docs, templates, and compositions. A portal written from scratch would also need upkeep after launch, when the maturity model says most of the work to provide a capability happens. Spend the quarter on the self-service database request, the golden path, and catalog entries. Before adopting a framework from the snapshot, check its current documentation and project status, because the snapshot lists the white paper's examples, not current recommendations.

</details>

### Task 6: Measures and a feedback loop

Choose one measure from each of the white paper's three groups for this slice, and write the roadmap decision each one could change. Then name two ways the team will learn what users need, and say who carries that input onto the roadmap.

<details><summary>Hint 1: where to look</summary>

The measurement table and the white paper's list of ways to learn user requirements in "Platform as a product."

</details>

<details><summary>Hint 2: a common mistake</summary>

**Lesson advice.** Choose measures from the white paper's groups rather than a count of portal visits, which none of its groups names. Do not rely on one survey alone either: the maturity model's highest measurement level holds that measuring from multiple angles gives a more holistic picture.

</details>

<details><summary>Check your measures</summary>

**Lesson advice.** User satisfaction and productivity: active users and retention of the path, which show whether teams keep choosing it and so whether to keep investing, though not why some leave; a short survey with the same questions each quarter shows whether users rate it well, then interview low scorers about what to fix. Organizational efficiency: the latency from a database request to a usable connection string, which shows whether requests take too long but not which step they wait in, so look at the steps before you choose what to automate; call the path self-service only when standard requests also complete without an operator. Product delivery: lead time for changes on services created from the path, which shows whether delivery is improving but not which step slows it, so a flat number is the cue to examine the path's delivery steps. For learning, combine interviews with teams that avoid the path and direct observation of one team creating a service. A platform product manager, or the lead acting in that role, carries the findings onto a published roadmap.

</details>

### Transfer: four platform decisions

These four fictional cases practise the investment decision, the shape of a self-service response, the discipline split, and measurement, in organizations other than FinTech-Fast. For each case, write what is going wrong and the next action before you open the feedback.

**A director wants the top level.** A company with five product teams already offers a golden path for web services and a self-service database request. A director wants every row of the maturity model at its highest level by next year, because that label sounds finished.

<details>
<summary>Weigh the proposal</summary>

**Lesson advice.** The mistake is treating a level as the goal. The maturity model says each higher level needs more funding and people's time, and that the useful output of an assessment is the list of things to improve. The next action is to list the requests the current platform does not answer well. Fund work for those only.

</details>

**A response that says "ready".** A team requests a message queue through the platform API. The response says "ready" and nothing else: no connection details, no location for credentials, no dashboard. The platform team says hiding the infrastructure is the point.

<details>
<summary>Evaluate the response</summary>

**Lesson advice.** The mistake is hiding configuration and observation along with the implementation. The white paper says to hide implementation complexity while letting users configure and observe certain services. The next action is to return the connection details, the credential location, and a dashboard link, as in the maturity model's database API example, while the provider keeps operating the queue.

</details>

**A new SRE group inherits everything.** A company forms an SRE group and gives it the on-call rotation, the developer portal, the service templates, and the release approvals, so every product team's release now waits in the SRE group's queue for approval.

<details>
<summary>Review the charter</summary>

**Lesson advice.** The mistake is one group answering three different questions. On-call and production reliability fit the SRE definition. The portal and templates are platform work for users inside the company. Release approvals that queue work between groups are the DevOps handoff problem. The next action is to split the charter by question, or to record explicitly which of the three questions this group answers.

</details>

**The target that moved.** A platform team was given a target for the number of new services created from templates. The number tripled in a quarter. Lead time for changes on those services did not move, and teams say they create a service from the template, then replace most of it.

<details>
<summary>Read the numbers</summary>

**Lesson advice.** The mistake is a measure that became a target, which the maturity model's reference to Goodhart's Law warns about. The count shows how many services started from the template, not whether teams kept it or delivered faster, so it rose without the outcome the target was meant to show. The next action is to pair the count with a delivery measure such as lead time, and to interview teams about why they replace the template, which also points at the template drift the model describes.

</details>

### Success Criteria

- [ ] Design a boundary for one capability that separates the platform team's interface, the provider's implementation, the product team's own work, and the escape hatch.
- [ ] Compare platform engineering, site reliability engineering, and DevOps by sorting FinTech-Fast's waits, including the one that holds two questions.
- [ ] Evaluate a thin layer against a portal built from scratch, using the maturity model's cost of higher levels and the work it places after release.
- [ ] Formulate one golden path with a template, documentation, a self-service database response, a support boundary, and a way for template fixes to reach existing services.
- [ ] Measure the slice with one measure from each of the white paper's three groups, each tied to a roadmap decision.

## Sources

- [CNCF Platforms White Paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md), tag-app-delivery commit `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d`
- [CNCF Platform Engineering Maturity Model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md), same commit
- [CNCF Platforms Working Group glossary](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md), same commit
- [Cloud Native Glossary: DevOps](https://glossary.cncf.io/devops/index.md)
- [Cloud Native Glossary: Site Reliability Engineering](https://glossary.cncf.io/site-reliability-engineering/index.md)
- [Backstage: Descriptor Format of Catalog Entities](https://raw.githubusercontent.com/backstage/backstage/24318cb168066c7db4a7b4ba28a699a4d5ad651e/docs/features/software-catalog/descriptor-format.md), backstage commit `24318cb168066c7db4a7b4ba28a699a4d5ad651e`

## Next Module

[Module 1.6: Security Practices (DevSecOps)](/prerequisites/modern-devops/module-1.6-devsecops/)
