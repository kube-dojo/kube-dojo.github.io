/**
 * Daily Dojo pack for Cloud Native 101 Module 1.5 (From Monolith to Microservices), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Cloud Native 101 1.5 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/cloud-native-101/module-1.5-monolith-to-microservices/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_WHY = {
  anchor: 'why-this-module-matters',
  title: 'Why this module matters',
};
const SECTION_EXTRACTION = {
  anchor: 'work-through-one-extraction',
  title: 'Work through one extraction',
};
const SECTION_WAIT = {
  anchor: 'choose-where-the-caller-waits',
  title: 'Choose where the caller waits',
};
const SECTION_MECHANISMS = {
  anchor: 'match-kubernetes-mechanisms-to-the-workload',
  title: 'Match Kubernetes mechanisms to the workload',
};
const SECTION_PATTERNS = {
  anchor: 'compare-a-gateway-a-sidecar-and-a-mesh',
  title: 'Compare a gateway, a sidecar, and a mesh',
};

const MONOLITHIC_APPS = {
  title: 'Microsoft .NET architecture guide: Common web application architectures',
  url: 'https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures',
};
const CONTAINERS_ORCHESTRATORS = {
  title: 'Microsoft .NET architecture guide: Leveraging containers and orchestrators',
  url: 'https://learn.microsoft.com/en-us/dotnet/architecture/cloud-native/leverage-containers-orchestrators',
};
const MICROSERVICES_STYLE = {
  title: 'Azure Architecture Center: Microservices architecture style',
  url: 'https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices',
};
const API_CONTRACTS = {
  title: 'Microsoft .NET architecture guide: Creating, evolving, and versioning microservice APIs and contracts',
  url: 'https://learn.microsoft.com/en-us/dotnet/architecture/microservices/architect-microservice-container-applications/maintain-microservice-apis',
};
const ASYNC_REQUEST_REPLY = {
  title: 'Azure Architecture Center: Asynchronous Request-Reply pattern',
  url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply',
};
const STRANGLER_FIG = {
  title: 'AWS Prescriptive Guidance: Strangler fig pattern',
  url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html',
};
const QUEUE_LOAD_LEVELING = {
  title: 'Azure Architecture Center: Queue-Based Load Leveling pattern',
  url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling',
};
const INTERSERVICE = {
  title: 'Azure Architecture Center: Interservice communication',
  url: 'https://learn.microsoft.com/en-us/azure/architecture/microservices/design/interservice-communication',
};
const TRANSIENT_FAULTS = {
  title: 'Azure Architecture Center: Transient fault handling',
  url: 'https://learn.microsoft.com/en-us/azure/architecture/best-practices/transient-faults',
};
const IDEMPOTENT_RETRIES = {
  title: 'Amazon Builders’ Library: Making retries safe with idempotent APIs',
  url: 'https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/',
};
const PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
};
const GATEWAY = {
  title: 'Azure Architecture Center: API gateways',
  url: 'https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway',
};
const SIDECAR_CONTAINERS = {
  title: 'Kubernetes documentation: Sidecar Containers',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/',
};
const ISTIO_OVERVIEW = {
  title: 'Istio documentation: What is Istio?',
  url: 'https://istio.io/latest/docs/overview/what-is-istio/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cn101-1-5-r1-ships-alone',
    number: 1,
    title: 'Independent Means It Ships Alone',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Someone says billing is “a separate service now”. The useful test is what has to ship with it. A monolith ships as one deployable application. In a modular monolith, catalog and image processing can live in separate modules, and a catalog fix can stay inside the catalog module, but shipping that fix still means releasing the whole application. A microservice implements a business capability and can be deployed independently. Its API is a contract with its callers, and a team can release the service on its own when a change preserves the contracts its callers depend on. Separate processes can still have tightly coupled releases: if two services change the same database tables, a schema change can force both teams to coordinate their releases.',
    workedExample: {
      title: 'A separate process that still ships with checkout',
      language: 'text',
      code:
        'Billing change     a schema change to tables it shares with checkout\n' +
        'Checkout change    needed to keep working with the new schema\n' +
        'Release            billing and checkout ship together',
      takeaway:
        'Billing runs in its own process, but the shared tables tie its release to checkout, so billing is not yet independently deployable.',
    },
    checks: [
      {
        id: 'cn101-1-5-r1-ships-alone-q1',
        prompt:
          'Your team calls billing a separate service from checkout. You are asked whether billing is independently deployable. Which evidence answers that?',
        options: [
          {
            id: 'a',
            label: 'A process list showing billing runs as its own process.',
            correct: false,
            explanation:
              'Counting processes or services does not judge independence. Separate processes can still have tightly coupled releases, for example when both change the same tables.',
          },
          {
            id: 'b',
            label: 'A billing change that keeps checkout’s contract and ships alone.',
            correct: true,
            explanation:
              'A team can release a service on its own when changes preserve the contracts its callers depend on, so a billing change that ships by itself is the evidence.',
          },
          {
            id: 'c',
            label: 'A release plan in which both teams agree on each date.',
            correct: false,
            explanation:
              'Coordinated releases are a sign of coupling, not independence: shared tables can force checkout and billing to change and ship together.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_WHY.anchor,
    parentSectionTitle: SECTION_WHY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONTAINERS_ORCHESTRATORS, MONOLITHIC_APPS, MICROSERVICES_STYLE, API_CONTRACTS],
  },
  {
    id: 'cn101-1-5-r1-ask-the-owner',
    number: 2,
    title: 'Ask the Owner, Not Its Tables',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have moved preview generation out of the retailer’s monolith into its own service, and catalog still needs to know when a preview is ready. Start by deciding who owns which data. Catalog owns product records, and the preview service owns preview status and output. Other services use the owner’s interface. Here, catalog submits an image identifier and gets back a URL for the job’s status endpoint, which it queries to find out whether the preview is ready. Reading or writing the preview service’s tables directly would tie catalog to their table layout. An acknowledgement means the job was accepted; while the worker generates the preview, the status endpoint can report the job as pending.',
    workedExample: {
      title: 'Catalog asks the preview service',
      language: 'text',
      code:
        'catalog -> preview service    submit image 7731\n' +
        'preview service -> catalog    accepted, status URL for job 7731\n' +
        'catalog -> status URL         pending\n' +
        'catalog -> status URL         completed',
      takeaway:
        'Catalog learns what it needs through the owner’s interface: first the acceptance, then pending, then completed, without touching the preview tables.',
    },
    checks: [
      {
        id: 'cn101-1-5-r1-ask-the-owner-q1',
        prompt:
          'You have moved preview generation out of a monolith into its own preview service. The catalog service submits an image, and the preview service accepts the job and returns a status URL for it. How should catalog find out whether that preview is ready?',
        options: [
          {
            id: 'a',
            label: 'Read the preview service’s status table directly.',
            correct: false,
            explanation:
              'Direct access to another service’s tables ties catalog to that table layout. The preview service owns the status, so catalog uses its interface.',
          },
          {
            id: 'b',
            label: 'Treat the acceptance response as the finished preview.',
            correct: false,
            explanation:
              'This reads an acknowledgement as completion. Acceptance means the job is queued; the status endpoint can report it as pending until the worker finishes.',
          },
          {
            id: 'c',
            label: 'Query the status URL it received for that job.',
            correct: true,
            explanation:
              'The preview service returned a status URL when it accepted the job, and catalog queries it to find out whether the preview is ready.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_EXTRACTION.anchor,
    parentSectionTitle: SECTION_EXTRACTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MICROSERVICES_STYLE, ASYNC_REQUEST_REPLY],
  },
  {
    id: 'cn101-1-5-r1-way-back',
    number: 3,
    title: 'Plan the Way Back Before the Pilot',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A pilot can go wrong, so decide how to back out before it starts. During an incremental migration, a routing layer can direct requests to either the old or the new implementation. In the preview pilot, only a pilot group’s new preview requests take the new path, and the team runs the same import load on both paths, comparing checkout response time and the time from preview acceptance to completion. Before the pilot, the team agrees on the longest wait it will accept for a preview. If previews exceed that limit while the monolith can still take requests, the routing layer sends new requests back to the monolith. For jobs already accepted, the preview worker can finish its queue, and catalog keeps checking the status URLs it received.',
    workedExample: {
      title: 'The pilot misses its limit',
      language: 'text',
      code:
        'Agreed limit            longest wait the team accepts for a preview\n' +
        'Pilot result            previews take longer than that limit\n' +
        'New preview requests    routed back to the monolith\n' +
        'Accepted preview jobs   worker finishes its queue; catalog checks status URLs',
      takeaway:
        'The return path covers both kinds of work: new requests change route, and jobs already accepted finish where they were accepted.',
    },
    checks: [
      {
        id: 'cn101-1-5-r1-way-back-q1',
        prompt:
          'Your team pilots a new preview service beside its monolith. A routing layer sends each new preview request to one or the other, and jobs the new service accepts wait in its worker’s queue. Before the pilot, the team agreed on the longest preview wait it would accept. Previews now take longer than that, while the monolith can still take requests. What should happen to new preview requests and to jobs already accepted?',
        options: [
          {
            id: 'a',
            label: 'New ones go to the monolith; accepted ones finish in the worker.',
            correct: true,
            explanation:
              'The routing layer sends new requests back to the monolith, while the preview worker finishes its queue and catalog keeps checking the status URLs it received.',
          },
          {
            id: 'b',
            label: 'New and accepted requests alike are sent back to the monolith.',
            correct: false,
            explanation:
              'Accepted jobs are already in the preview worker’s queue, and catalog holds their status URLs, so the worker can finish them while only new requests change route.',
          },
          {
            id: 'c',
            label: 'New ones keep going to the pilot until its queue is empty.',
            correct: false,
            explanation:
              'Past the agreed limit, the plan is to send new requests back to the monolith. Adding them to the pilot’s queue keeps feeding the path that missed the limit.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_EXTRACTION.anchor,
    parentSectionTitle: SECTION_EXTRACTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [STRANGLER_FIG, QUEUE_LOAD_LEVELING],
  },
  {
    id: 'cn101-1-5-r1-wait-now-or-later',
    number: 4,
    title: 'Does the Caller Need the Answer Now?',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'For each call, ask whether the caller needs the answer to take its next step. If it does, make a synchronous call, which waits for a response. Checkout needs a price before it submits an order, so a slow price service can delay checkout. A request timeout puts a time limit on that wait: if the limit expires, checkout can show “Price unavailable. Try again.” and leave the order unsubmitted. If the caller can hand off the work, use an asynchronous workflow, where a queue holds accepted requests until a worker can process them. When a call times out, the caller may be unsure whether the request succeeded, so a retry uses the same job identifier and the worker can recognize the duplicate.',
    workedExample: {
      title: 'Two calls, two answers',
      language: 'text',
      code:
        'Checkout needs a price     synchronous call, with a timeout\n' +
        '  timeout expires          "Price unavailable. Try again."; order not submitted\n' +
        'Catalog uploads an image   asynchronous: queued, accepted, finished later',
      takeaway:
        'Checkout cannot submit without a price, so it waits within a limit, while the upload can move on as soon as the work is accepted.',
    },
    checks: [
      {
        id: 'cn101-1-5-r1-wait-now-or-later-q1',
        prompt:
          'An appointment page must tell a patient whether a slot is booked before they leave the page. The service that confirms bookings is slow today. How should the page deal with the slow service?',
        options: [
          {
            id: 'a',
            label: 'Show the slot as booked once the request is queued.',
            correct: false,
            explanation:
              'This reads acceptance as completion. The patient needs the answer before leaving, so wait for confirmation before saying the slot is booked.',
          },
          {
            id: 'b',
            label: 'Wait with no time limit until the service answers.',
            correct: false,
            explanation:
              'A slow service delays its caller. A request timeout puts a limit on the wait, and on timeout the page can tell the patient that the booking status is unknown.',
          },
          {
            id: 'c',
            label: 'Wait for confirmation; on timeout, say the status is unknown.',
            correct: true,
            explanation:
              'The patient needs the answer for their next step, so the page waits, within a timeout. On timeout, it says the booking status is unknown, and a retry uses the same request identifier.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_WAIT.anchor,
    parentSectionTitle: SECTION_WAIT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INTERSERVICE, TRANSIENT_FAULTS, QUEUE_LOAD_LEVELING, IDEMPOTENT_RETRIES, ASYNC_REQUEST_REPLY],
  },
  {
    id: 'cn101-1-5-r1-started-not-ready',
    number: 5,
    title: 'Started Is Not Ready',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A new preview Pod has started, but the program that generates previews is still loading, and you do not want regular Service traffic to reach it yet. A readiness probe checks whether a container is ready to serve requests, and a failed check can remove the Pod from regular Service traffic. A liveness probe does something else: after enough failures, it can trigger a container restart. Choose between them with one question: should the process wait before accepting traffic, or could restarting it fix the problem? A Pod that is still initializing needs readiness. Reserve liveness for a condition a restart could fix, such as a container that has stopped making progress.',
    workedExample: {
      title: 'A preview Pod still loading',
      language: 'text',
      code:
        'Pod preview-6f2    container started, preview program still loading\n' +
        'Readiness probe    failing -> out of regular Service traffic\n' +
        'Liveness probe     passing -> no restart\n' +
        'Program loaded     readiness passes -> Pod receives traffic',
      takeaway:
        'Readiness kept traffic away while the program loaded, and liveness had nothing a restart could fix, so the container kept running.',
    },
    checks: [
      {
        id: 'cn101-1-5-r1-started-not-ready-q1',
        prompt:
          'Your preview container starts quickly, but its program takes a while to load, and requests that reach it during loading fail. What do you configure?',
        options: [
          {
            id: 'a',
            label: 'A liveness probe, so the container restarts until ready.',
            correct: false,
            explanation:
              'This uses liveness to keep an initializing Pod out of traffic. A liveness failure can cause a restart; readiness is what decides traffic eligibility.',
          },
          {
            id: 'b',
            label: 'A readiness probe, so the Pod stays out of Service traffic.',
            correct: true,
            explanation:
              'Readiness checks whether the container can serve requests, and a failed check can keep the Pod out of regular Service traffic until the program has loaded.',
          },
          {
            id: 'c',
            label: 'No probe, since the Service waits for the container to start.',
            correct: false,
            explanation:
              'Started is not the same as ready. A failed readiness check can remove a started Pod from regular Service traffic.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MECHANISMS.anchor,
    parentSectionTitle: SECTION_MECHANISMS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PROBES],
  },
  {
    id: 'cn101-1-5-r1-entry-beside-between',
    number: 6,
    title: 'At the Entry, Beside, or Between',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'An API gateway, a sidecar and a service mesh are easy to mix up, so place each one by where it acts. An API gateway sits at the entry point for client requests and routes them to backends behind a stable external interface, such as a single public address. A sidecar runs beside an application, for example as a helper container in the same Pod, and suits a helper such as a log collector; include its CPU and memory in the workload plan. A service mesh acts across traffic between services: proxies handle that traffic on behalf of the services and apply shared policy, such as mutual TLS, which encrypts a connection and lets both peers verify each other’s identities. Configuring a mesh adds work.',
    workedExample: {
      title: 'Three needs, three places',
      language: 'text',
      code:
        'One public address for catalog requests       API gateway\n' +
        'Collect each preview Pod’s local log file      log-collector sidecar in each Pod\n' +
        'Encrypted connections between services        service mesh with mutual TLS',
      takeaway:
        'Each need points to where it happens: at the entry for clients, inside one Pod, or on traffic between services.',
    },
    checks: [
      {
        id: 'cn101-1-5-r1-entry-beside-between-q1',
        prompt:
          'Each preview Pod writes a local log file, and a log collector needs access to that file. Where do you run the collector?',
        options: [
          {
            id: 'a',
            label: 'As a sidecar container, one beside each replica.',
            correct: true,
            explanation:
              'A sidecar runs beside the application in the same Pod and can share the log volume. Plan for one collector alongside each preview replica.',
          },
          {
            id: 'b',
            label: 'At the API gateway, which sees client requests.',
            correct: false,
            explanation:
              'A gateway acts at the entry point for client requests. The file is written inside each preview Pod, so its helper belongs beside the application.',
          },
          {
            id: 'c',
            label: 'In the service mesh, which handles service traffic.',
            correct: false,
            explanation:
              'A mesh’s proxies handle traffic between services. Collecting a local file is the job of a helper running beside the application.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PATTERNS.anchor,
    parentSectionTitle: SECTION_PATTERNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GATEWAY, SIDECAR_CONTAINERS, ISTIO_OVERVIEW],
  },
];

export const CLOUD_NATIVE_101_MODULE_1_5_PACK: DailyPack = {
  id: 'cloud-native-101-module-1.5',
  title: 'From Monolith to Microservices',
  subtitle: 'Decide what ships together, who owns the data, when a caller waits, and where each pattern acts.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.5: From Monolith to Microservices',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
