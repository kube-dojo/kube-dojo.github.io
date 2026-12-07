/**
 * Daily Dojo pack for Philosophy & Design Module 1.4 (Dead Ends), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * module 1.4 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/philosophy-design/module-1.4-dead-ends/';
const LAB_ID = 'Technology Radar Audit';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-technology-radar-audit`;

const ORCHESTRATION_SECTION = {
  anchor: 'diagnose-orchestration-dead-ends',
  title: 'Diagnose Orchestration Dead Ends',
};
const RUNTIME_SECTION = {
  anchor: 'separate-docker-images-from-the-kubernetes-runtime',
  title: 'Separate Docker Images From the Kubernetes Runtime',
};
const OWNERSHIP_SECTION = {
  anchor: 'define-configuration-and-workload-ownership',
  title: 'Define Configuration and Workload Ownership',
};

const SWARM_DOCS = {
  title: 'Docker documentation: Swarm mode',
  url: 'https://docs.docker.com/engine/swarm/',
};
const MESOS_ATTIC = {
  title: 'Apache Attic: Apache Mesos',
  url: 'https://attic.apache.org/projects/mesos.html',
};
const MESOS_ARCHITECTURE = {
  title: 'Apache Mesos documentation: Architecture',
  url: 'https://mesos.apache.org/documentation/architecture/',
};
const CONTAINER_RUNTIMES = {
  title: 'Kubernetes 1.35 documentation: Container runtimes',
  url: 'https://v1-35.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/',
};
const CRI_DOCS = {
  title: 'Kubernetes 1.35 documentation: Container Runtime Interface (CRI)',
  url: 'https://v1-35.docs.kubernetes.io/docs/concepts/containers/cri/',
};
const K8S_COMPONENTS = {
  title: 'Kubernetes 1.35 documentation: Kubernetes components',
  url: 'https://v1-35.docs.kubernetes.io/docs/concepts/overview/components/',
};
const COMPOSE_DOCS = {
  title: 'Docker documentation: Docker Compose',
  url: 'https://docs.docker.com/compose/',
};
const COMPOSE_PRODUCTION = {
  title: 'Docker documentation: Use Compose in production',
  url: 'https://docs.docker.com/compose/how-tos/production/',
};
const COMPOSE_VOLUMES = {
  title: 'Docker documentation: Compose file volumes',
  url: 'https://docs.docker.com/reference/compose-file/volumes/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'philosophy-1-4-r2-which-swarm',
    number: 1,
    title: 'Which Swarm Is Dead?',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Teams often hear "that tool is dead, do not use it." Getting that call wrong is expensive either way: a team may rewrite a system that works, or keep one that has no future. So before you believe "dead", find out exactly which product is meant. Docker Swarm is container orchestration from Docker, the same kind of job Kubernetes does, and its name covers two products: Classic Swarm, an earlier standalone product, and Swarm mode, the orchestration built into Docker Engine. Docker’s documentation tells the two apart and gives them different statuses, so a claim about "Swarm" can hold for one product and not the other. Find out which product and version your team runs, then check that product’s dated status record before anyone plans a migration.',
    workedExample: {
      title: 'A colleague says "Swarm is dead"',
      language: 'text',
      code:
        'Colleague:      "Swarm is dead, we must migrate."\n' +
        'The name covers two products:\n' +
        '  Classic Swarm  an earlier standalone product\n' +
        '  Swarm mode     orchestration built into Docker Engine\n' +
        'Your team runs:  Swarm mode\n' +
        'Next step:       read the dated status record for Swarm mode, not for "Swarm"',
      takeaway:
        'Naming the product turns an alarming claim into one you can check against that product’s own status record, before any migration is planned.',
    },
    checks: [
      {
        id: 'philosophy-1-4-r2-which-swarm-q1',
        prompt:
          'Another team tells you their Docker Swarm cluster has to be replaced because Swarm is no longer developed. What should you ask them first?',
        options: [
          {
            id: 'a',
            label: 'Nothing; the name Swarm already tells you it is no longer developed.',
            correct: false,
            explanation:
              'This lets the product name decide. The name covers two products, Classic Swarm and Swarm mode in Docker Engine, and Docker’s documentation gives them different statuses.',
          },
          {
            id: 'b',
            label: 'Whether they run Classic Swarm or Swarm mode in Docker Engine.',
            correct: true,
            explanation:
              'The claim can hold for one product and not the other. Knowing which product they run tells you which status record to check before anyone plans a replacement.',
          },
          {
            id: 'c',
            label: 'How quickly they can move their services over to Kubernetes.',
            correct: false,
            explanation:
              'This starts the migration before the claim is checked. If the claim describes the other product, the cluster they run may need no replacement at all.',
          },
        ],
      },
    ],
    parentAnchor: ORCHESTRATION_SECTION.anchor,
    parentSectionTitle: ORCHESTRATION_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SWARM_DOCS],
  },
  {
    id: 'philosophy-1-4-r2-retirement-record',
    number: 2,
    title: 'What a Retirement Record Tells You',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are deciding whether to take on a system that someone describes as running on a retired project. Before that word changes your decision, read the record behind it. Apache Mesos was a two-level resource scheduler, and Marathon ran on it to orchestrate containers. When someone says Mesos is retired, they are pointing at a recorded fact with a date: the Apache Attic record shows that the Apache Mesos project was retired in August 2025, and that its move to the Attic was completed in October 2025. That record dates the end of the Apache project. It is not a complete support assessment of any one team’s Mesos installation: the distribution a team runs, the frameworks it uses and its maintenance arrangements are separate questions, answered by separate evidence.',
    workedExample: {
      title: 'A headline and the record behind it',
      language: 'text',
      code:
        'Headline:      "Mesos is dead"\n' +
        'Record behind it:\n' +
        '  Apache Attic, Apache Mesos\n' +
        '  Retired:     August 2025\n' +
        '  Attic move:  completed October 2025',
      takeaway:
        'The word “dead” rests on a dated record about the Apache project, which you can read for yourself before it changes a decision.',
    },
    checks: [
      {
        id: 'philosophy-1-4-r2-retirement-record-q1',
        prompt:
          'You are offered a contract to maintain a company’s existing Mesos and Marathon setup, and you have read the Apache Attic record showing that the Apache Mesos project was retired. What do you still need to find out before you decide?',
        options: [
          {
            id: 'a',
            label: 'Nothing more: the record shows the setup has no support.',
            correct: false,
            explanation:
              'The record dates the end of the Apache project. It is not a support assessment of one company’s installation, so it cannot tell you whether this setup is supported.',
          },
          {
            id: 'b',
            label: 'Which distribution it runs and who maintains it now.',
            correct: true,
            explanation:
              'The distribution a team runs, the frameworks it uses and its maintenance arrangements are separate questions, answered by separate evidence. The Attic record answers none of them.',
          },
          {
            id: 'c',
            label: 'The migration deadline the Attic record sets for users.',
            correct: false,
            explanation:
              'The record dates the retirement of the Apache project, in August 2025. It sets no deadline for any one company and says nothing about where or when to move.',
          },
        ],
      },
    ],
    parentAnchor: ORCHESTRATION_SECTION.anchor,
    parentSectionTitle: ORCHESTRATION_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MESOS_ATTIC, MESOS_ARCHITECTURE],
  },
  {
    id: 'philosophy-1-4-r2-dockershim',
    number: 3,
    title: 'Removing Dockershim Did Not Remove Dockerfiles',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'You may hear "Kubernetes removed Docker, so we have to rewrite our Dockerfiles." Start by separating two things the word Docker covers: Dockerfiles and image builds on one side, and Docker Engine, a container runtime, on the other. On each node, Kubernetes runs the kubelet and a container runtime. Before version 1.24, a built-in piece called dockershim connected the kubelet to Docker Engine. Kubernetes 1.24 removed that built-in dockershim. It did not remove Dockerfiles or image building. Kubernetes 1.35 requires a runtime that speaks CRI, the communication interface between the kubelet and a container runtime; containerd and CRI-O are documented examples, and an external adapter, cri-dockerd, can still connect the kubelet to Docker Engine. So the removal is a question about how the node reaches its runtime, not about how images are built.',
    workedExample: {
      title: 'Before and after 1.24',
      language: 'text',
      code:
        'Before 1.24:  kubelet -> built-in dockershim -> Docker Engine\n' +
        'After 1.24:   kubelet -> CRI -> containerd\n' +
        '              kubelet -> CRI -> cri-dockerd (external) -> Docker Engine\n' +
        'Building an image from a Dockerfile: not part of this change',
      takeaway:
        'Only the kubelet’s connection to the runtime changed; building images from Dockerfiles is a separate workflow that the removal did not touch.',
    },
    checks: [
      {
        id: 'philosophy-1-4-r2-dockershim-q1',
        prompt:
          'Your team builds its images from Dockerfiles, and its cluster is being upgraded past Kubernetes 1.24. A teammate warns that the image builds will break because Kubernetes removed Docker. What did Kubernetes remove?',
        options: [
          {
            id: 'a',
            label: 'Its support for building images from Dockerfiles in a cluster.',
            correct: false,
            explanation:
              'This confuses the node runtime with image building. Kubernetes 1.24 removed the built-in dockershim integration, not Dockerfiles or image building.',
          },
          {
            id: 'b',
            label: 'The built-in dockershim that connected the kubelet to Docker Engine.',
            correct: true,
            explanation:
              'Kubernetes 1.24 removed built-in dockershim, the kubelet’s connection to Docker Engine. Dockerfiles and image building were not part of that removal.',
          },
          {
            id: 'c',
            label: 'The option of using Docker Engine as a node’s container runtime.',
            correct: false,
            explanation:
              'An external adapter, cri-dockerd, can still connect the kubelet to Docker Engine. Only the built-in dockershim was removed.',
          },
        ],
      },
    ],
    parentAnchor: RUNTIME_SECTION.anchor,
    parentSectionTitle: RUNTIME_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONTAINER_RUNTIMES, CRI_DOCS, K8S_COMPONENTS],
  },
  {
    id: 'philosophy-1-4-r2-compose-production',
    number: 4,
    title: 'Starting on a Laptop Is Not Production Fit',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Your team runs its services with Compose on one server, and someone asks whether that can stay in production. Docker Compose defines and runs multi-container applications from one YAML file, and Docker documents using Compose in production, including deployment on a single server, with production settings such as ports, environment variables, restart policy and logging. So the name Compose is not a reason to reject a setup. It is not proof of fit either. What decides is how the service’s own requirements compare with that documented model: what must happen when the server fails, where durable data lives and how it is restored, and how updates are rolled out. Those are questions you answer with the service’s requirements and with tests, not with the tool’s name.',
    workedExample: {
      title: 'Where does the data live?',
      language: 'yaml',
      code:
        'services:\n' +
        '  api:\n' +
        '    image: myapi:v1\n' +
        '    ports:\n' +
        '      - "8080:8080"\n' +
        '  db:\n' +
        '    image: postgres:13\n' +
        '    volumes:\n' +
        '      - db-data:/var/lib/postgresql/data\n' +
        'volumes:\n' +
        '  db-data:',
      takeaway:
        'The database keeps its data in the named volume db-data; the file alone does not show where that volume is stored or how it would be restored after the server fails.',
    },
    checks: [
      {
        id: 'philosophy-1-4-r2-compose-production-q1',
        prompt:
          'A startup runs its services with Compose on one large server, and they all worked on the developers’ laptops first. What decides whether this setup can stay in production?',
        options: [
          {
            id: 'a',
            label: 'Whether tests show it meets the service’s failure, data and update needs.',
            correct: true,
            explanation:
              'Docker documents Compose production use, so the setup is judged by the service’s requirements: what happens when the server fails, how data is restored and how updates roll out.',
          },
          {
            id: 'b',
            label: 'Whether it already runs without problems on the developers’ laptops.',
            correct: false,
            explanation:
              'A laptop start shows the application starts. It does not show what happens when the production server fails or how its data is restored, which the requirements must answer.',
          },
          {
            id: 'c',
            label: 'Whether Docker presents Compose as a development tool rather than production.',
            correct: false,
            explanation:
              'Docker documents using Compose in production, including on a single server, so the tool’s label is not a reason to reject the setup.',
          },
        ],
      },
    ],
    parentAnchor: OWNERSHIP_SECTION.anchor,
    parentSectionTitle: OWNERSHIP_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [COMPOSE_DOCS, COMPOSE_PRODUCTION, COMPOSE_VOLUMES],
  },
];

export const PHILOSOPHY_DEAD_ENDS_PACK: DailyPack = {
  id: 'philosophy-dead-ends',
  title: 'Dead Ends: Judging a Technology',
  subtitle: 'Tell a retired project from a tool that may not fit, and look for the evidence that decides.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.4: Dead Ends - Technologies We Skip',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
