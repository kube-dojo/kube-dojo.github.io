# Guidance record — Modern DevOps 1.5

Author proposals for every `author_guidance` claim on page SHA-256 `2eac139f5f37ea3e318cebdabd236dd1860163a06299c9ee516290d94b578607`, commit `1e899687d2dbf97458daabbd118f7d65ba5fbb91`. Premises are factual statements the advice relies on. Candidates are captured sources, not this page.

## MD15-G001 (lines 60–61)

**Lesson advice.** When adoption is low, interview and observe users before you require migration. The white paper treats a mandate without feedback as a likely source of resistance, and it treats user requirements as the input to the roadmap.

- P1: The white paper says platform teams that release features without feedback, or that rely on top-down mandates, are almost certain to meet resistance, and it lists interviews, hackathons, issue trackers, surveys, and observation as ways to learn requirements.

## MD15-G002 (lines 72–73)

**Lesson advice.** For a first supported path, choose a capability the white paper calls frequently required and undifferentiated, such as pipelines, databases, or observability. Make the template and the documentation excellent for that one path before you promise the same support for every workload.

- P1: The white paper says frequently required, undifferentiated capabilities such as pipelines, databases, and observability may be a good place to start.
- P2: The white paper describes a golden path as a template and documentation, and its example workflow builds, scans, tests, deploys, and observes a web application on Kubernetes.

## MD15-G003 (lines 76–77)

**Lesson advice.** Publish the escape hatch in the same place as the golden path. State which capabilities the platform offers, and state that a team which brings its own capability also operates that capability. Do not describe the exception as supported in the same way as the path.

- P1: The white paper's optional-and-composable attribute says a product team may provision and operate a capability the platform does not offer, and its example is a graph database.

## MD15-G004 (lines 88–89)

**Lesson advice.** If teams are not yet repeating the same provisioning work, keep the platform as thin as a documented procedure and a managed service. Fund a thicker layer when you can name the repeated work and its cost. The maturity model says a higher level is not the goal by itself.

- P1: The white paper's small example of a platform is a wiki page with links to procedures for provisioning capabilities from providers.
- P2: The white paper says to build the thinnest viable platform layer over managed providers and to use open source frameworks for docs, templates, and compositions.
- P3: The maturity model says each higher level requires more funding and people's time, that the highest level should not be a goal, and that the useful output is the list of next improvements.

## MD15-G005 (lines 92–93)

**Lesson advice.** Treat these three names as answers to different questions in the CNCF glossary. Do not treat them as three titles for one team.

- P1: The three glossary entries answer different questions: DevOps the delivery lifecycle, site reliability engineering production behavior, and platform engineering the platform product.

## MD15-G006 (lines 106–107)

**Lesson advice.** When an incident is open, use the row that matches the question in front of you. Unreliable production behavior is the SRE question in the glossary. A team that cannot find the supported way to request a capability is the platform question. A delivery process that still throws work over a handoff is the DevOps question. Do not assign all three questions to one roster entry unless the people involved have actually accepted each of those definitions.

- P1: The Cloud Native Glossary says site reliability engineering ensures that code running in production works, through monitoring, alerting, debugging, and troubleshooting.
- P2: The Platforms Working Group glossary says platform engineering designs, builds, operates, and evolves the platform product, whose users include app developers and app operators.
- P3: The Cloud Native Glossary describes DevOps as a methodology in which teams own the path from application development to production operations, which requires a shift in culture and processes.
- P4: The three glossary entries answer different questions: DevOps the delivery lifecycle, site reliability engineering production behavior, and platform engineering the platform product.

## MD15-G007 (lines 116–117)

**Lesson advice.** Delay a dedicated platform group when you cannot name a repeated capability that several teams already rebuild. A wiki page that links to procedures for provisioning capabilities from providers is the white paper's small example of a platform. Add people and a product roadmap when the same request keeps arriving and the current path still depends on finding the person who remembers the steps.

- P1: The white paper's small example of a platform is a wiki page with links to procedures for provisioning capabilities from providers.
- P2: The white paper says frequently required, undifferentiated capabilities such as pipelines, databases, and observability may be a good place to start.

## MD15-G008 (lines 120–121)

**Lesson advice.** The [maturity model](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md)'s provisional interface level is the row that fits a team which has not yet written down shared expectations. The [white paper](https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md)'s thinnest layer is the row that fits a team whose providers already exist.

- P1: The maturity model says the provisional interface level can be particularly effective for teams at early stage companies and for efforts that have not documented expectations.
- P2: The white paper says to build the thinnest viable platform layer over managed providers and to use open source frameworks for docs, templates, and compositions.

## MD15-G009 (lines 126–127)

**Lesson advice.** Verify a project's current documentation before you treat an example cell as a choice. The header lists example projects under a capability.

- P1: The white paper's capability-table header is Example CNCF/CDF Projects.

## MD15-G010 (lines 150–150)

| Start with one repeated capability | Choose pipelines, databases, or observability, which the white paper calls frequently required and undifferentiated. Ship the template and the docs for that path before you add another. |

- P1: The white paper says frequently required, undifferentiated capabilities such as pipelines, databases, and observability may be a good place to start.
- P2: The white paper describes a golden path as a template and documentation, and its example workflow builds, scans, tests, deploys, and observes a web application on Kubernetes.

## MD15-G011 (lines 151–151)

| Attach the interface to user research | Use the paper's list: interviews, hackathons, issue trackers, surveys, and observation of usage. Put a product manager on the roadmap when the team can staff one. |

- P1: The white paper says platform teams that release features without feedback, or that rely on top-down mandates, are almost certain to meet resistance, and it lists interviews, hackathons, issue trackers, surveys, and observation as ways to learn requirements.
- P2: The white paper says to prioritize capabilities many product teams need, and to include product managers so the roadmap represents platform users.

## MD15-G012 (lines 152–152)

| Keep the path optional | State the graph-database rule in the paper's terms: a product team may provision and operate a capability the platform does not offer. |

- P1: The white paper's optional-and-composable attribute says a product team may provision and operate a capability the platform does not offer, and its example is a graph database.

## MD15-G013 (lines 153–153)

| Prefer a thin layer over managed providers | Build the interface. Leave the backing service with a managed provider or an internal infrastructure team when that service already exists. |

- P1: The white paper says a platform team should build and maintain a capability only when it is not available from a managed provider or an internal infrastructure team.
- P2: The white paper says to build the thinnest viable platform layer over managed providers and to use open source frameworks for docs, templates, and compositions.

## MD15-G014 (lines 154–154)

| A portal button that only opens a ticket | The white paper's self-service example returns a database locator and credentials from a tool or a form, with minimal manual intervention. A button that files a request for a person to finish later is still the maturity model's provisional, manual request. Label it as a manual request until the automation returns the result. |

- P1: The white paper's self-service example is a user who requests a database and receives a locator and credentials from a command-line tool or a portal form, on demand and with minimal manual intervention.
- P2: The maturity model says a provisional interface provides capabilities mainly through manual requests and can fit a team that has not yet documented shared expectations.

## MD15-G015 (lines 155–155)

| Mandating migration before anyone has succeeded with the path | The white paper says mandates without feedback meet resistance. The maturity model separates that extrinsic push from intrinsic pull, where users choose the platform because it reduces cognitive load. |

- P1: The white paper says platform teams that release features without feedback, or that rely on top-down mandates, are almost certain to meet resistance, and it lists interviews, hackathons, issue trackers, surveys, and observation as ways to learn requirements.
- P2: The maturity model separates extrinsic push, including mandates, from intrinsic pull, where users choose the platform because it reduces cognitive load.

## MD15-G016 (lines 156–156)

| Treating the top maturity level as the goal | The model says each higher level costs more funding and time, and that the useful output is the list of next improvements. |

- P1: The maturity model says each higher level requires more funding and people's time, that the highest level should not be a goal, and that the useful output is the list of next improvements.

## MD15-G017 (lines 157–158)

| Copying a neighbor's scripts | The model's provisional adoption state is one in which product teams each maintain their own set of scripts or tools to deploy their applications. A golden path is the documented, tested pattern that replaces that private copy for the common case. |

- P1: The maturity model says provisional adoption includes product teams each maintaining their own scripts or tools to deploy their applications.
- P2: The white paper describes a golden path as a template and documentation, and its example workflow builds, scans, tests, deploys, and observes a web application on Kubernetes.

## MD15-G018 (lines 161–162)

**Lesson advice.** Use the questions in this order when someone asks whether to buy, build, or wait.

- P1: The white paper says frequently required, undifferentiated capabilities such as pipelines, databases, and observability may be a good place to start.

## MD15-G019 (lines 163–163)

1. Name the repeated work. The white paper's starting set is pipelines, databases, and observability. If the pain is production behavior rather than the request path, the Cloud Native Glossary's SRE entry is the discipline that addresses monitoring, alerting, and debugging.

- P1: The white paper says frequently required, undifferentiated capabilities such as pipelines, databases, and observability may be a good place to start.
- P2: The Cloud Native Glossary says site reliability engineering ensures that code running in production works, through monitoring, alerting, debugging, and troubleshooting.

## MD15-G020 (lines 164–164)

2. Name the interface you would add. A golden path, in the paper, is a template and documentation. Self-service, in the paper, returns the capability with minimal manual intervention. A portal, in the capability table, publishes documentation, a service catalog, and project templates.

- P1: The white paper describes a golden path as a template and documentation, and its example workflow builds, scans, tests, deploys, and observes a web application on Kubernetes.
- P2: The white paper's self-service example is a user who requests a database and receives a locator and credentials from a command-line tool or a portal form, on demand and with minimal manual intervention.
- P3: The white paper's web-portal row publishes documentation, a service catalog, project templates, and telemetry about systems and capabilities.

## MD15-G021 (lines 165–165)

3. Name the maturity step and its cost. The model says a higher level needs more funding and more time, and that the highest level is not the goal. If a wiki page that links to procedures for provisioning capabilities from providers already covers the request, that is the paper's small example of a platform.

- P1: The maturity model says each higher level requires more funding and people's time, that the highest level should not be a goal, and that the useful output is the list of next improvements.
- P2: The white paper's small example of a platform is a wiki page with links to procedures for provisioning capabilities from providers.

## MD15-G022 (lines 166–167)

4. Name who implements the capability. The paper says the platform team should build a capability only when no managed provider and no internal infrastructure team already provides it.

- P1: The white paper says a platform team should build and maintain a capability only when it is not available from a managed provider or an internal infrastructure team.

## MD15-G023 (lines 176–176)

| Renaming the operations group "platform" while requests still wait on a person | Compare the request with the white paper's self-service example. If a person still fulfills it, say so. |

- P1: The white paper's self-service example is a user who requests a database and receives a locator and credentials from a command-line tool or a portal form, on demand and with minimal manual intervention.
- P2: The three glossary entries answer different questions: DevOps the delivery lifecycle, site reliability engineering production behavior, and platform engineering the platform product.

## MD15-G024 (lines 177–177)

| Hiding every operational detail, including configuration and observation | The paper says to hide implementation complexity and still allow users to configure and observe certain services. |

- P1: The white paper says a platform should encapsulate implementation details and hide architectural complexity, and that users should still be able to configure and observe certain services.
- P2: The white paper says users must not be responsible for operating the services the platform offers, and that they should not have to manage the database server.

## MD15-G025 (lines 178–178)

| Promising equal support for every database, language, and runtime | Start with one frequently required capability. Publish the escape hatch for the rest. |

- P1: The white paper's optional-and-composable attribute says a product team may provision and operate a capability the platform does not offer, and its example is a graph database.

## MD15-G026 (lines 179–179)

| Substituting a portal visit count for the paper's measures | Report a measure the white paper names: active users or retention, a satisfaction survey such as Net Promoter Score, the wait from request to fulfillment, or one of the four delivery metrics it attributes to DORA. |

- P1: The white paper names active users and retention, Net Promoter Score or other satisfaction surveys, the wait from request to fulfillment, and four DORA metrics: deployment frequency, lead time for changes, time to restore services, and change failure rate. It also says to use the smallest viable effort to gather feedback, and that simple surveys and analysis of user behavior may be most valuable initially.

## MD15-G027 (lines 180–181)

| Staffing one group to own reliability, the portal, and every delivery handoff | Use the three glossary questions in the comparison table. Split the work by the question, or record that one group has accepted more than one of those definitions. |

- P1: The three glossary entries answer different questions: DevOps the delivery lifecycle, site reliability engineering production behavior, and platform engineering the platform product.

## MD15-G028 (lines 186–187)

**Lesson advice.** Use the site reliability engineering entry for the production failure: that glossary page says SRE is about code in production working, through monitoring, alerting, debugging, and troubleshooting. Use the platform engineering entry for the confusing template: that discipline designs and evolves the platform, whose interfaces include templates and documentation. The two complaints can be open at the same time. They are not the same question.

- P1: The Cloud Native Glossary says site reliability engineering ensures that code running in production works, through monitoring, alerting, debugging, and troubleshooting.
- P2: The Platforms Working Group glossary says platform engineering designs, builds, operates, and evolves the platform product, whose users include app developers and app operators.
- P3: The white paper describes a golden path as a template and documentation, and its example workflow builds, scans, tests, deploys, and observes a web application on Kubernetes.

## MD15-G029 (lines 198–199)

**Lesson advice.** Make each standard request something the user can place and receive with minimal manual intervention. The paper's concrete example is a database: the user requests it and receives a locator and credentials from a command-line tool or a portal form. Apply that shape to the other two requests only where the platform already offers those capabilities. Where it does not, the optional-and-composable attribute says the product team may have to provision and operate the missing piece.

- P1: The white paper's self-service example is a user who requests a database and receives a locator and credentials from a command-line tool or a portal form, on demand and with minimal manual intervention.
- P2: The white paper's optional-and-composable attribute says a product team may provision and operate a capability the platform does not offer, and its example is a graph database.

## MD15-G030 (lines 204–205)

**Lesson advice.** Learn why users are not choosing the path before you rely on a mandate. The white paper says features released without feedback, or adoption that relies on top-down mandates, are almost certain to meet resistance. It lists user interviews, hackathons, issue trackers, surveys, and direct observation of usage as ways to learn requirements. The maturity model calls mandate-driven use extrinsic push, and it describes a later state in which users choose the platform because it reduces cognitive load.

- P1: The white paper says platform teams that release features without feedback, or that rely on top-down mandates, are almost certain to meet resistance, and it lists interviews, hackathons, issue trackers, surveys, and observation as ways to learn requirements.
- P2: The maturity model separates extrinsic push, including mandates, from intrinsic pull, where users choose the platform because it reduces cognitive load.

## MD15-G031 (lines 222–223)

**Lesson advice.** Use the white paper's optional-and-composable attribute. The product team may provision and operate the extra data store. The platform team should not describe that store as one of the capabilities it operates. If the same request becomes common, the paper's product attribute says to prioritize capabilities that many product teams need, which is the point at which the extra store could join the platform.

- P1: The white paper's optional-and-composable attribute says a product team may provision and operate a capability the platform does not offer, and its example is a graph database.
- P2: The white paper says to prioritize capabilities many product teams need, and to include product managers so the roadmap represents platform users.

## MD15-G032 (lines 236–237)

**Lesson advice.** Pick the service shape the teams actually repeat. The white paper's starting examples are pipelines, databases, and observability, and its golden-path example is a template plus documentation for a web application, including build, scan, test, deploy, and observe. Offer a managed data store through the self-service shape: the user requests it and receives a locator and credentials. Write down the capabilities you will not operate. The paper's graph-database paragraph is the pattern for that sentence.

- P1: The white paper says frequently required, undifferentiated capabilities such as pipelines, databases, and observability may be a good place to start.
- P2: The white paper describes a golden path as a template and documentation, and its example workflow builds, scans, tests, deploys, and observes a web application on Kubernetes.
- P3: The white paper's self-service example is a user who requests a database and receives a locator and credentials from a command-line tool or a portal form, on demand and with minimal manual intervention.
- P4: The white paper's optional-and-composable attribute says a product team may provision and operate a capability the platform does not offer, and its example is a graph database.

## MD15-G033 (lines 246–247)

**Lesson advice.** The web-portal row says to publish documentation, a service catalog, and project templates, plus telemetry about systems and capabilities. The observability row says to publish telemetry to stakeholders. The identity row says workloads need locators and secrets to use resources and capabilities. Stay inside those words.

- P1: The white paper's web-portal row publishes documentation, a service catalog, project templates, and telemetry about systems and capabilities.
- P2: The white paper's application observability row says to instrument applications, gather and analyze telemetry, and publish that information to stakeholders.
- P3: The white paper's identity and secret services row says to ensure workloads have locators and secrets to use resources and capabilities, and to enable services to identify themselves to other services.

## MD15-G034 (lines 256–257)

**Lesson advice.** Prefer the thin layer. The white paper says to build the thinnest viable platform over managed providers, and to use open source frameworks for docs, templates, and compositions. Its capability table names Backstage as one example project for web portals, beside Skooner and Ortelius, under the header "Example CNCF/CDF Projects." Verify the chosen project's current documentation before you treat that example as the project to adopt. Build a capability yourselves only when no managed provider and no internal infrastructure team already provides it.

- P1: The white paper says to build the thinnest viable platform layer over managed providers and to use open source frameworks for docs, templates, and compositions.
- P2: The white paper's capability-table header is Example CNCF/CDF Projects.
- P3: The white paper says a platform team should build and maintain a capability only when it is not available from a managed provider or an internal infrastructure team.

## MD15-G035 (lines 266–267)

**Lesson advice.** From user satisfaction, use a survey the paper names, such as Net Promoter Score, or another satisfaction survey. From organizational efficiency, use the wait from a database request to the locator and credentials. From product delivery, use one of the four DORA measures the paper lists, such as lead time for changes. If a measure does not change a roadmap decision, drop it. The paper also says to use the smallest viable effort to gather feedback, and that simple surveys and analysis of user behavior may be most valuable at the start, so do not block the slice on a large measurement program.

- P1: The white paper names active users and retention, Net Promoter Score or other satisfaction surveys, the wait from request to fulfillment, and four DORA metrics: deployment frequency, lead time for changes, time to restore services, and change failure rate. It also says to use the smallest viable effort to gather feedback, and that simple surveys and analysis of user behavior may be most valuable initially.

## MD15-G036 (lines 276–277)

**Lesson advice.** Pick two from user interviews, hackathons, issue trackers, surveys, and direct observation of usage. Let a product manager, if you have one, represent those users in the roadmap. The paper says features shipped without that feedback meet resistance. A survey alone is one item on the list, not the whole list.

- P1: The white paper says platform teams that release features without feedback, or that rely on top-down mandates, are almost certain to meet resistance, and it lists interviews, hackathons, issue trackers, surveys, and observation as ways to learn requirements.
- P2: The white paper says to prioritize capabilities many product teams need, and to include product managers so the roadmap represents platform users.

## MD15-G037 (lines 289–290)

**Lesson advice.** The failure is treating the top level as the goal. The model says each higher level costs more funding and more time, and that the useful output is the list of next improvements. The white paper's wiki-page example is already a platform. The next action is to name one repeated request the wiki does not answer. Fund another layer for that request only.

- P1: The maturity model says each higher level requires more funding and people's time, that the highest level should not be a goal, and that the useful output is the list of next improvements.
- P2: The white paper's small example of a platform is a wiki page with links to procedures for provisioning capabilities from providers.

## MD15-G038 (lines 298–299)

**Lesson advice.** The failure is calling maintainer-dependent templates self-service. The maturity model says paved roads and golden paths at that level often still need deep expertise and maintainer support. Self-service, in the same model, gives users autonomy and needs little maintainer support. The next action is to say which of those two levels the template has reached, and to keep maintainer help visible until a user can finish the common request alone.

- P1: The maturity model says paved roads and golden paths often still need maintainer support, while self-service gives users autonomy and needs little maintainer support.

## MD15-G039 (lines 307–308)

**Lesson advice.** The failure is hiding configuration and observation along with the implementation. The white paper says to encapsulate implementation details, and it also says users should be able to configure and observe certain services. The database example returns a locator and credentials. The next action is to return those, plus a way to see the service, and to keep the backing implementation off the user's list of things to operate.

- P1: The white paper says a platform should encapsulate implementation details and hide architectural complexity, and that users should still be able to configure and observe certain services.
- P2: The white paper's self-service example is a user who requests a database and receives a locator and credentials from a command-line tool or a portal form, on demand and with minimal manual intervention.
- P3: The white paper says users must not be responsible for operating the services the platform offers, and that they should not have to manage the database server.

## MD15-G040 (lines 316–317)

**Lesson advice.** The failure is the maturity model's provisional adoption state: product teams each maintain their own set of scripts or tools to deploy their applications. The next action is one golden path for that database, in the white paper's sense of a template and documentation, offered as self-service when a user can receive the locator and credentials without finding the script's author. Leave unusual data stores on the escape hatch.

- P1: The maturity model says provisional adoption includes product teams each maintaining their own scripts or tools to deploy their applications.
- P2: The white paper describes a golden path as a template and documentation, and its example workflow builds, scans, tests, deploys, and observes a web application on Kubernetes.
- P3: The white paper's self-service example is a user who requests a database and receives a locator and credentials from a command-line tool or a portal form, on demand and with minimal manual intervention.
- P4: The white paper's optional-and-composable attribute says a product team may provision and operate a capability the platform does not offer, and its example is a graph database.
