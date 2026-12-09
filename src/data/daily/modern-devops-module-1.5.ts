import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/modern-devops/module-1.5-platform-engineering/';
const LAB_ID = 'Hands-On Exercise: Design one platform slice';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-design-one-platform-slice`;
const CNCF = 'https://raw.githubusercontent.com/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d';

const WHITE_PAPER = { title: 'CNCF: Platforms White Paper', url: `${CNCF}/platforms-whitepaper/latest/index.md` };
const MATURITY_MODEL = {
  title: 'CNCF: Platform Engineering Maturity Model',
  url: `${CNCF}/platforms-maturity-model/v1/index.md`,
};
const PLATFORMS_GLOSSARY = {
  title: 'CNCF: Platforms Working Group glossary',
  url: `${CNCF}/platforms-wg/glossary/_index.md`,
};
const DEVOPS = { title: 'CNCF Cloud Native Glossary: DevOps', url: 'https://glossary.cncf.io/devops/index.md' };
const SRE = {
  title: 'CNCF Cloud Native Glossary: Site reliability engineering',
  url: 'https://glossary.cncf.io/site-reliability-engineering/index.md',
};

const units: readonly DailyUnit[] = [
  {
    id: 'md-1-5-r1-follow-a-request',
    number: 1,
    title: 'Follow a Request',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have a documented path for requesting a database, and you want to tell whether it offers self-service. The form is one part of your path. If your request creates work for an operator, a person still fulfills it even if the form is easy to use. With self-service, you can get the capability on demand with minimal manual intervention. A database path can return what you need to connect and observe the service while the provider handles its operation.',
    workedExample: {
      title: 'One form, two outcomes',
      language: 'text',
      code:
        'You submit a request for the standard database size.\n' +
        'In the first design the form gives you a ticket number. The provider creates the database the next day.\n' +
        'In the second design the request creates the database and returns connection details and a dashboard.\n' +
        'The provider still operates the database service in the second design.',
      takeaway:
        'You get a convenient request form in both designs. The second gives you the capability through the request itself.',
    },
    checks: [
      {
        id: 'md-1-5-r1-follow-a-request-q1',
        prompt:
          'You already have a portal form for the standard database size. You use the managed database once it exists, and the platform provider operates it. Which change turns that request path into self-service for your team?',
        options: [
          {
            id: 'a',
            label: 'The form provisions the database and delivers the connection details.',
            correct: true,
            explanation:
              'You trigger provisioning through the request. The path gives you access to the result while the provider continues operating the database service.',
          },
          {
            id: 'b',
            label: 'The form assigns a provisioning ticket to an operator and shows progress.',
            correct: false,
            explanation:
              'You can see where your request is in the queue, but the ticket still hands fulfillment to a person. Seeing its status is different from receiving a database on demand.',
          },
          {
            id: 'c',
            label: 'The form sends a guide for building a database server.',
            correct: false,
            explanation:
              'You get instructions for operating your own server. The path was meant to provide a database the platform provider continues operating.',
          },
        ],
      },
      {
        id: 'md-1-5-r1-follow-a-request-q2',
        variantOf: 'md-1-5-r1-follow-a-request-q1',
        prompt:
          'Your team wants a standard test database from a platform service. Three request paths are available. Which one gives you self-service for that request?',
        options: [
          {
            id: 'a',
            label: 'You get a case number and an operator sends database access later.',
            correct: false,
            explanation:
              'Your request starts the work, but you depend on an operator to give you the database. The case number is a record of the request.',
          },
          {
            id: 'b',
            label: 'You get a guide for creating and maintaining the server yourself.',
            correct: false,
            explanation:
              'You can follow the guide independently, but the path hands you the work of providing and operating the service. Your goal is to receive a database from the platform.',
          },
          {
            id: 'c',
            label: 'You get connection details as the tool creates the database.',
            correct: true,
            explanation:
              'You receive the capability as a result of your request. You can connect when it is ready without a person fulfilling the standard request.',
          },
        ],
      },
    ],
    parentAnchor: 'golden-paths-and-self-service',
    parentSectionTitle: 'Golden paths and self-service',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WHITE_PAPER, MATURITY_MODEL],
  },
  {
    id: 'md-1-5-r1-map-responsibilities',
    number: 2,
    title: 'Map Responsibilities',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You use the platform for several capabilities, but your product needs a data store that the platform does not offer. In an optional and composable platform, you can keep the capabilities that fit and provide the missing one yourself. For a service you bring, your team arranges its setup and carries its operation. A written boundary lets your team and the platform team see which work stays on each side.',
    workedExample: {
      title: 'One service outside the platform',
      language: 'text',
      code:
        'Your recommendation team already uses the platform’s delivery workflow.\n' +
        'Your new feature needs a graph database, which the platform does not supply.\n' +
        'You keep the delivery workflow and set up the graph database for the feature.\n' +
        'You operate that database, and the platform team continues supporting the workflow it offers.',
      takeaway:
        'You can use part of the platform and carry a separate operational responsibility for the capability you bring.',
    },
    checks: [
      {
        id: 'md-1-5-r1-map-responsibilities-q1',
        prompt:
          'Your product needs a graph database that the platform does not provide. The platform’s build and deployment workflow meets your needs. Your team has room to set up and maintain the database. Which agreement fits an optional and composable platform?',
        options: [
          {
            id: 'a',
            label: 'Keep the workflow and have the platform team operate the database you set up.',
            correct: false,
            explanation:
              'You can keep the workflow. Your database is a capability outside the platform’s offer, so its operation belongs to the team that brings it under this arrangement.',
          },
          {
            id: 'b',
            label: 'Keep the workflow and have your team set up and operate the database.',
            correct: true,
            explanation:
              'You stay on a path that helps you and provide the missing capability on your side of the boundary. This gives both teams a clear account of their work.',
          },
          {
            id: 'c',
            label: 'Replace the workflow and have your team operate the database on its own stack.',
            correct: false,
            explanation:
              'You take responsibility for the database, but you also discard a capability that already serves you. You can combine that workflow with a service you provide yourself.',
          },
        ],
      },
      {
        id: 'md-1-5-r1-map-responsibilities-q2',
        variantOf: 'md-1-5-r1-map-responsibilities-q1',
        prompt:
          'Your search team uses the platform’s deployment path and needs a specialized data store that the platform has no plans to supply. You have people to maintain it and want to keep getting value from the platform. Which boundary fits?',
        options: [
          {
            id: 'a',
            label: 'Your team keeps the path and takes on both setup and ongoing operation of the store.',
            correct: true,
            explanation:
              'You keep the shared deployment capability. Your team both provides and operates the specialized service it needs outside the platform.',
          },
          {
            id: 'b',
            label: 'Your team keeps the path and gives the platform team operation of the store.',
            correct: false,
            explanation:
              'You keep the useful path, but you would hand off a service the platform does not offer. The team that brings the store carries the operating work in this arrangement.',
          },
          {
            id: 'c',
            label: 'Your team builds a deployment path and operates the store alongside it.',
            correct: false,
            explanation:
              'You could run the store yourself without rebuilding deployment. The model lets you use the parts of the platform that help your product.',
          },
        ],
      },
    ],
    parentAnchor: 'optional-paths-and-the-escape-hatch',
    parentSectionTitle: 'Optional paths and the escape hatch',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WHITE_PAPER, MATURITY_MODEL],
  },
  {
    id: 'md-1-5-r1-name-the-problem',
    number: 3,
    title: 'Name the Problem',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You see several kinds of work on the same board. Site reliability engineering asks how to keep an application working in production. Platform engineering builds and evolves capabilities your product teams can use. DevOps tackles work fragmented across handoffs by giving a team ownership from development through production operations. When you face a specific problem, identifying what needs to change helps you put that work with people who can address it.',
    workedExample: {
      title: 'Three reports in one week',
      language: 'text',
      code:
        'Your checkout service starts returning errors after release. You investigate signals from the running service for the reliability work.\n' +
        'Your teams struggle to start projects from a confusing template. You treat that template as a platform capability to improve.\n' +
        'Your release waits between teams that each own one stage. You treat that as a lifecycle ownership problem.',
      takeaway:
        'You route work by the thing that needs to change, even when the reports involve the same application.',
    },
    checks: [
      {
        id: 'md-1-5-r1-name-the-problem-q1',
        prompt:
          'Your checkout feature was released yesterday. Today buyers see errors while submitting orders. You have time for one piece of work to address their report. Which would you choose?',
        options: [
          {
            id: 'a',
            label: 'Add better alert defaults to the template for new services.',
            correct: false,
            explanation:
              'You would improve a platform capability for new projects. The work in front of you concerns the checkout service people are using now.',
          },
          {
            id: 'b',
            label: 'Reassign lifecycle ownership to remove the release handoff.',
            correct: false,
            explanation:
              'You would address a queue between groups that own separate stages. Your report concerns errors after the feature reached production.',
          },
          {
            id: 'c',
            label: 'Trace the failed transactions in the running service.',
            correct: true,
            explanation:
              'You are trying to keep an application working in production. Monitoring and debugging the checkout behavior address that reliability question.',
          },
        ],
      },
      {
        id: 'md-1-5-r1-name-the-problem-q2',
        variantOf: 'md-1-5-r1-name-the-problem-q1',
        prompt:
          'Your search feature is live and customers report intermittent delays. Your team has room to pick up one of the proposed tasks in response. Which work addresses their report?',
        options: [
          {
            id: 'a',
            label: 'Examine performance data from the running service during a slow call.',
            correct: true,
            explanation:
              'You are diagnosing how well the running feature works for users. Observing and debugging the live service address that problem directly.',
          },
          {
            id: 'b',
            label: 'Add a performance test to the shared template for new projects.',
            correct: false,
            explanation:
              'You would change a capability developers use. The users in your report are waiting on a response from the production feature.',
          },
          {
            id: 'c',
            label: 'Reorganize the teams that hand off changes on the way to release.',
            correct: false,
            explanation:
              'You would change who owns stages of delivery. The delay you need to explain happens in search after release, during use.',
          },
        ],
      },
    ],
    parentAnchor: 'platform-engineering-site-reliability-engineering-and-devops',
    parentSectionTitle: 'Platform engineering, site reliability engineering, and DevOps',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEVOPS, SRE, PLATFORMS_GLOSSARY, WHITE_PAPER],
  },
  {
    id: 'md-1-5-r1-pick-an-investment',
    number: 4,
    title: 'Pick an Investment',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have one improvement to fund and several teams maintain their own versions of a routine deployment workflow. A golden path can put a tested workflow behind a project template and documentation. A portal can publish an interface, but a portal by itself leaves you with the separate scripts. You can prioritize the shared workflow when repeated deployment work is the problem and budget for support and upgrades after release.',
    workedExample: {
      title: 'Three versions of one workflow',
      language: 'text',
      code:
        'Your three teams run the same checks and deployment steps with separate scripts.\n' +
        'You choose a shared workflow for the common steps and provide a project template and documentation.\n' +
        'A new service can start on that path instead of writing another version of the same workflow.\n' +
        'Your platform team plans time to maintain the path after launch.',
      takeaway:
        'You use the investment to replace repeated work and include the cost of keeping the shared path usable.',
    },
    checks: [
      {
        id: 'md-1-5-r1-pick-an-investment-q1',
        prompt:
          'Three teams start new services by writing separate scripts for the same deployment steps. Each team knows how to release on infrastructure that meets its needs. You can fund one improvement to reduce the repeated scripting. Which proposal does that?',
        options: [
          {
            id: 'a',
            label: 'Publish a portal that links to each team’s deployment procedure.',
            correct: false,
            explanation:
              'You make the procedures easier to find. Each team still works on its own implementation of the common steps.',
          },
          {
            id: 'b',
            label: 'Offer a project template with a documented deployment workflow.',
            correct: true,
            explanation:
              'You give the teams a common, usable path for the repeated steps. A new project can start from it instead of writing another version.',
          },
          {
            id: 'c',
            label: 'Build a replacement infrastructure service for the existing scripts.',
            correct: false,
            explanation:
              'You would replace a capability that already meets the teams’ needs. Keeping separate deployment scripts leaves your repeated work in place.',
          },
        ],
      },
      {
        id: 'md-1-5-r1-pick-an-investment-q2',
        variantOf: 'md-1-5-r1-pick-an-investment-q1',
        prompt:
          'Your teams can find their deployment scripts and release without waiting for approval from a specialist. They each update separate scripts when a common test and deployment step changes. What would reduce that repeated maintenance for new projects?',
        options: [
          {
            id: 'a',
            label: 'Publish each team’s delivery steps on a platform home page.',
            correct: false,
            explanation:
              'You would improve discovery. The teams already know where to find their scripts and would still maintain their own copies of the workflow.',
          },
          {
            id: 'b',
            label: 'Adopt a common runtime and publish its deployment requirements.',
            correct: false,
            explanation:
              'You would change where the services run while leaving the separate implementations of the repeated step in place.',
          },
          {
            id: 'c',
            label: 'Offer a reusable template that uses one maintained delivery workflow.',
            correct: true,
            explanation:
              'You give new projects a common place to get the repeated steps. The shared path can be maintained as a capability instead of being rewritten independently.',
          },
        ],
      },
    ],
    parentAnchor: 'decision-framework',
    parentSectionTitle: 'Decision framework',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MATURITY_MODEL, WHITE_PAPER],
  },
  {
    id: 'md-1-5-r1-read-platform-measures',
    number: 5,
    title: 'Read Platform Measures',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You need to decide whether to keep investing in a path after teams have tried it. Returning use tells you whether those teams keep choosing it. A visitor count tells you about interest in the portal, and request-to-fulfillment time tells you how long a request takes, but neither shows who comes back to the path. Returning use helps you decide whether to investigate further or keep investing. You need a different kind of evidence to learn why teams leave.',
    workedExample: {
      title: 'The same teams after the pilot',
      language: 'text',
      code:
        'You see that six teams used the path during the pilot.\n' +
        'Four of those six use the path again in the following month.\n' +
        'The portal also gets more visitors, including people who have yet to use the path.\n' +
        'You use four of six as evidence about returning teams. The portal total answers a different question.',
      takeaway:
        'You can see that some teams came back. That count gives you a place to investigate without telling you why the other teams stopped.',
    },
    checks: [
      {
        id: 'md-1-5-r1-read-platform-measures-q1',
        prompt:
          'Your pilot teams tried a standard path for launching services. Those teams each launch another service in the following month. You want evidence about whether they kept using the path. Which measure helps?',
        options: [
          {
            id: 'a',
            label: 'The share of pilot teams deploying through the path again.',
            correct: true,
            explanation:
              'You follow the same teams into a later period. Their continued use tells you about retention on the path.',
          },
          {
            id: 'b',
            label: 'The total number of visits to the path’s page by pilot teams.',
            correct: false,
            explanation:
              'You can see that people visit the portal. The visits do not show whether teams that tried your path choose it again.',
          },
          {
            id: 'c',
            label: 'The typical fulfillment time for requests from the pilot teams.',
            correct: false,
            explanation:
              'You learn how long a request takes. That wait does not tell you whether the teams from the pilot come back.',
          },
        ],
      },
      {
        id: 'md-1-5-r1-read-platform-measures-q2',
        variantOf: 'md-1-5-r1-read-platform-measures-q1',
        prompt:
          'You launched a path for creating test environments. Your first teams tried it during a trial and need more environments this month. You want to know whether those teams came back to the path. Which count helps?',
        options: [
          {
            id: 'a',
            label: 'The number of trial teams reading the path’s documentation for test environments.',
            correct: false,
            explanation:
              'You measure attention to the documentation, including visits without a request. You do not see whether the teams still get environments through the path.',
          },
          {
            id: 'b',
            label: 'The number of trial teams getting environments through the path this month.',
            correct: true,
            explanation:
              'You look at continued use by the teams that tried the path. That is the group whose retention you need to measure.',
          },
          {
            id: 'c',
            label: 'The number of trial teams hitting their delivery target this month.',
            correct: false,
            explanation:
              'You learn how many teams met a delivery target. That does not tell you how they got their test environments or whether they came back to the path.',
          },
        ],
      },
    ],
    parentAnchor: 'measuring-a-platform',
    parentSectionTitle: 'Measuring a platform',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WHITE_PAPER, MATURITY_MODEL],
  },
];

export const MODERN_DEVOPS_MODULE_1_5_PACK: DailyPack = {
  id: 'modern-devops-module-1.5',
  title: 'Platform Engineering Concepts',
  subtitle: 'Practice decisions about internal platform requests, responsibilities, investments and measures.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.5: Platform Engineering Concepts',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
