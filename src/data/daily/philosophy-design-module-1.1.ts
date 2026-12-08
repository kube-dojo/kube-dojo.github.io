/**
 * Daily Dojo pack for Philosophy & Design Module 1.1 (Kubernetes Origins and Orchestration Tradeoffs),
 * written to docs/daily-dojo/pack-spec.md (#2278, #4143). The pack keeps the withdrawn pack's id; every
 * unit id is new. Every idea, example, correct option and explanation rests on SUPPORTED claims of the
 * accepted module 1.1 claim set whose recorded sources are official; the unit-to-claim map travels with
 * the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/';
const LAB_ID = 'Written orchestration reflection';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-written-orchestration-reflection`;

const DECLARATIVE_SECTION = {
  anchor: 'what-declarative-operation-changes',
  title: 'What declarative operation changes',
};
const EXTEND_SECTION = { anchor: 'how-teams-extend-the-api', title: 'How teams extend the API' };
const DECISION_SECTION = { anchor: 'decision-framework', title: 'Decision framework' };
const JAVA_SECTION = {
  anchor: 'worked-example-schedule-a-java-batch-job',
  title: 'Worked example: schedule a Java batch job',
};

const K8S_DECLARATIVE = {
  title: 'Kubernetes documentation: Declarative Management of Kubernetes Objects Using Configuration Files',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/',
};
const K8S_CONTROLLER = {
  title: 'Kubernetes documentation: Controllers',
  url: 'https://kubernetes.io/docs/concepts/architecture/controller/',
};
const K8S_ARCHITECTURE = {
  title: 'Kubernetes documentation: Cluster Architecture',
  url: 'https://kubernetes.io/docs/concepts/architecture/',
};
const K8S_SCHEDULER = {
  title: 'Kubernetes documentation: Kubernetes Scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};
const K8S_REPLICASET = {
  title: 'Kubernetes documentation: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const K8S_DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const K8S_CUSTOM_RESOURCES = {
  title: 'Kubernetes documentation: Custom Resources',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/',
};
const K8S_RBAC = {
  title: 'Kubernetes documentation: Using RBAC Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
};
const K8S_SERVICE = {
  title: 'Kubernetes documentation: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const K8S_PODS = {
  title: 'Kubernetes documentation: Pods',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/',
};
const DOCKER_SWARM = {
  title: 'Docker documentation: Swarm mode',
  url: 'https://docs.docker.com/engine/swarm/',
};
const COMPOSE_PRODUCTION = {
  title: 'Docker documentation: Use Compose in production',
  url: 'https://docs.docker.com/compose/how-tos/production/',
};
const DOCKER_IMAGE = {
  title: 'Docker documentation: What is an image?',
  url: 'https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-an-image/',
};
const NOMAD_JAVA = {
  title: 'HashiCorp Nomad documentation: Java task driver',
  url: 'https://developer.hashicorp.com/nomad/docs/drivers/java',
};

const units: readonly DailyUnit[] = [
  {
    id: 'philosophy-1-1-r1-declared-count-stands',
    number: 1,
    title: 'The Declared Count Stands',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You run a web service through a Deployment that declares three replicas, and you need to know what happens when its Pods disappear. Imperative operation specifies an action, such as starting another container on a particular host. Declarative management submits a description of the intended state instead, and a controller compares current state with that target and takes steps to bring the two closer. This is reconciliation, and Docker Swarm mode also reconciles declarative services. In Kubernetes, a Deployment controller manages ReplicaSets, and the ReplicaSet controller maintains the requested Pod count. When a replacement Pod exists without an assigned node, the scheduler selects a feasible node. If no node fits, the desired replica count still stands and the Pod stays unscheduled.',
    workedExample: {
      title: 'Two Pods deleted by hand',
      language: 'text',
      code:
        'Declared:    a Deployment with 3 replicas\n' +
        'Observed:    1 Pod left after 2 were deleted by hand\n' +
        'Controller:  the ReplicaSet controller creates 2 replacement Pods\n' +
        'Scheduler:   picks a feasible node for each replacement\n' +
        'No node fits: the Pod stays unscheduled; the count of 3 still stands',
      takeaway:
        'The declaration sets the target, so the controllers work back toward three Pods, and scheduling decides where each replacement can run.',
    },
    checks: [
      {
        id: 'philosophy-1-1-r1-declared-count-stands-q1',
        prompt:
          'A Deployment declares three replicas. Someone deletes two of its Pods by hand, and the controllers observe that one Pod remains. What happens next?',
        options: [
          {
            id: 'a',
            label: 'The desired count drops to one, matching the single Pod that is still running.',
            correct: false,
            explanation:
              'Deleting Pods changes the current state, not the declared target. The desired replica count still stands, which is why the controllers act on the difference.',
          },
          {
            id: 'b',
            label: 'The two deleted Pods stay gone until someone starts each one again by hand.',
            correct: false,
            explanation:
              'Waiting for a start command is imperative operation. Here a controller compares the current state with the declared target and takes steps to bring the two closer.',
          },
          {
            id: 'c',
            label: 'The ReplicaSet controller creates two replacements for the scheduler to place.',
            correct: true,
            explanation:
              'The ReplicaSet controller maintains the requested Pod count, so it creates replacements. Each one then needs a feasible node from the scheduler, and stays unscheduled if no node fits.',
          },
        ],
      },
    ],
    parentAnchor: DECLARATIVE_SECTION.anchor,
    parentSectionTitle: DECLARATIVE_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DOCKER_SWARM, K8S_CONTROLLER, K8S_DECLARATIVE, K8S_ARCHITECTURE, K8S_SCHEDULER, K8S_REPLICASET, K8S_DEPLOYMENT],
  },
  {
    id: 'philosophy-1-1-r1-type-and-controller',
    number: 2,
    title: 'A New API Type Needs a Controller',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are evaluating a tool that adds its own resource type to Kubernetes. A Custom Resource Definition (CRD) adds a resource type to the Kubernetes API, and the API can then store and serve objects of that type. Storing and serving an object does not carry out what it declares. A custom controller can watch those objects and act on them to make the declared state happen. The CRD adds the API type, while the controller implements the behavior. So before you adopt such an extension, identify the API objects it owns, which controller acts on them, which permissions it needs, and how you would see whether it has reconciled a request.',
    workedExample: {
      title: 'A hypothetical report type',
      language: 'text',
      code:
        'Install the CRD:   adds a "Report" resource type to the API\n' +
        'Create a Report:   the API stores the object and serves it back\n' +
        'Still needed:      a controller that watches Report objects\n' +
        '                   and acts on them, with the permissions it needs',
      takeaway:
        'The API accepting a Report object shows that the type exists; producing what the object declares depends on a controller that watches it.',
    },
    checks: [
      {
        id: 'philosophy-1-1-r1-type-and-controller-q1',
        prompt:
          'Your team installs a CRD that adds a resource type for scheduled reports, and creating a report object now succeeds. What makes a report actually get produced?',
        options: [
          {
            id: 'a',
            label: 'A controller that watches report objects and acts on them.',
            correct: true,
            explanation:
              'A custom controller watches the objects of the new type and acts on them to make the declared state happen. The CRD and the API make the type available; acting on its objects is the controller’s job.',
          },
          {
            id: 'b',
            label: 'The API server, which stores the object and serves it to clients.',
            correct: false,
            explanation:
              'Storing and serving the object is what the API does for the new type. Acting on what the object declares is the work of a controller that watches it.',
          },
          {
            id: 'c',
            label: 'The CRD, which defines the new resource type and its behavior.',
            correct: false,
            explanation:
              'The CRD adds the API type, while the controller implements the behavior. Installing the CRD gives the report objects a place in the API, not a component that acts on them.',
          },
        ],
      },
    ],
    parentAnchor: EXTEND_SECTION.anchor,
    parentSectionTitle: EXTEND_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_CUSTOM_RESOURCES, K8S_CONTROLLER, K8S_RBAC],
  },
  {
    id: 'philosophy-1-1-r1-simplest-platform-first',
    number: 3,
    title: 'Let the Recovery Requirement Pick the Platform',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are choosing where to run a small service, and the requirement for recovery decides how much platform it needs. Docker Compose can deploy an application’s containers on a single server. Consider it if the service can tolerate that server being unavailable while someone restores it by hand. For a service that must survive losing a host, compare what restores replicas and how traffic reaches the replacements: automatic replacement on another host requires a multi-host orchestrator, such as Swarm mode, which reassigns replicas from a crashed worker. If the requirement later changes to replacement on another host without waiting for manual recovery, revisit the choice.',
    workedExample: {
      title: 'Matching the platform to the recovery requirement',
      language: 'text',
      code:
        'Users can wait for manual restore  -> evaluate Compose on one server first\n' +
        'Must survive losing a host         -> compare what restores replicas\n' +
        '                                      and how traffic reaches them\n' +
        'Requirement changes later          -> revisit the choice',
      takeaway:
        'The recovery requirement, not the size of the platform, decides where the comparison starts: a service whose users can wait fits on one server until that requirement changes.',
    },
    checks: [
      {
        id: 'philosophy-1-1-r1-simplest-platform-first-q1',
        prompt:
          'Two containers run one internal tool on a single server. Its users can wait while someone restores the server by hand after a failure, and the team has no other platform requirements. Which option should the team evaluate first?',
        options: [
          {
            id: 'a',
            label: 'Kubernetes, so that a replacement starts on another host after a failure.',
            correct: false,
            explanation:
              'Replacement on another host answers a requirement this tool does not have, since its users can wait for a manual restore. It becomes the comparison to make if that requirement changes.',
          },
          {
            id: 'b',
            label: 'Docker Compose on that server, restored by hand after a failure.',
            correct: true,
            explanation:
              'Compose can deploy the containers on a single server, which fits a service that can tolerate that server being unavailable. Restoring by hand then means someone deploys the containers again and restores the data the tool needs.',
          },
          {
            id: 'c',
            label: 'Swarm mode, so that replicas move to a surviving host after a failure.',
            correct: false,
            explanation:
              'Reassigning replicas from a crashed worker needs a multi-host orchestrator, which this tool does not require while its users can wait. The choice is revisited if they stop being able to wait.',
          },
        ],
      },
    ],
    parentAnchor: DECISION_SECTION.anchor,
    parentSectionTitle: DECISION_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [COMPOSE_PRODUCTION, DOCKER_SWARM, K8S_SERVICE, K8S_REPLICASET],
  },
  {
    id: 'philosophy-1-1-r1-who-maintains-java',
    number: 4,
    title: 'Who Keeps Java Up to Date',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your team runs a nightly report from an existing JAR file, a packaged Java program, and is comparing Nomad and Kubernetes for it. The two paths put the Java runtime in different places, so they give different people the job of updating it. Nomad’s Java task driver runs a JAR and needs Java installed on the Nomad client, the machine that runs the task, so the clients’ Java maintenance process governs the runtime the job uses. A Kubernetes Pod runs containers from images. If you package the Java runtime and the job in an image, changing that runtime means updating the image, so someone has to rebuild the image for Java updates. Comparing the two paths means comparing who owns those updates.',
    workedExample: {
      title: 'Where the Java runtime lives',
      language: 'text',
      code:
        'Nomad, Java driver:  runs the JAR; Java is installed on the client\n' +
        '                     -> the clients\' Java updates cover the job\n' +
        'Kubernetes Pod:      runs a container from an image\n' +
        '                     -> Java inside the image; rebuild it for Java updates',
      takeaway:
        'The runtime moves from the machine into the image, and with it the update job moves from whoever maintains the machines to whoever rebuilds the image.',
    },
    checks: [
      {
        id: 'philosophy-1-1-r1-who-maintains-java-q1',
        prompt:
          'A team runs a nightly job from an existing JAR file, and another team keeps Java updated on the machines that would run it. Which comparison of Nomad and Kubernetes for this job is correct?',
        options: [
          {
            id: 'a',
            label: 'Nomad’s Java driver uses Java on the machines; Kubernetes runs the job from a maintained image.',
            correct: true,
            explanation:
              'Nomad’s Java task driver runs a JAR with Java installed on the client, so the existing Java maintenance covers the job. A Kubernetes Pod runs containers from images, and if the image packages the Java runtime, someone owns rebuilding it for Java updates.',
          },
          {
            id: 'b',
            label: 'Nomad’s Java driver uses Java on the machines; Kubernetes runs the JAR through a Java driver too.',
            correct: false,
            explanation:
              'A Java task driver is how Nomad runs a JAR. A Kubernetes Pod runs containers from images, so the job reaches Kubernetes as a container image.',
          },
          {
            id: 'c',
            label: 'Nomad runs the job from a maintained image; Kubernetes uses the Java installed on the machines.',
            correct: false,
            explanation:
              'This swaps the two paths. Nomad’s Java driver uses Java installed on the client, while a Kubernetes Pod runs containers from images.',
          },
        ],
      },
    ],
    parentAnchor: JAVA_SECTION.anchor,
    parentSectionTitle: JAVA_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NOMAD_JAVA, K8S_PODS, DOCKER_IMAGE],
  },
];

export const PHILOSOPHY_WHY_KUBERNETES_WON_PACK: DailyPack = {
  id: 'philosophy-why-kubernetes-won',
  title: 'Orchestration Tradeoffs: What Each Choice Asks of You',
  subtitle: 'See what reconciliation does, what an API extension still needs, and how a requirement picks the platform.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.1: Kubernetes Origins and Orchestration Tradeoffs',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
