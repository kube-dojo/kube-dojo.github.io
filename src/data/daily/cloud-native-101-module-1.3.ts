/**
 * Daily Dojo pack for Cloud Native 101 Module 1.3 (What Is Kubernetes?), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised lesson outcome, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Cloud Native 101 1.3 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/cloud-native-101/module-1.3-what-is-kubernetes/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_REQUEST = {
  anchor: 'what-the-cluster-does-with-a-request',
  title: 'What the cluster does with a request',
};
const SECTION_RECOVERY = {
  anchor: 'recovery-changes-and-stable-access',
  title: 'Recovery, changes and stable access',
};
const SECTION_WHERE = {
  anchor: 'where-kubernetes-runs',
  title: 'Where Kubernetes runs',
};
const SECTION_DECIDE = {
  anchor: 'decide-whether-you-need-orchestration',
  title: 'Decide whether you need orchestration',
};

const OVERVIEW = {
  title: 'Kubernetes documentation: Overview',
  url: 'https://kubernetes.io/docs/concepts/overview/',
};
const COMPONENTS = {
  title: 'Kubernetes documentation: Kubernetes Components',
  url: 'https://kubernetes.io/docs/concepts/overview/components/',
};
const CONTROLLING_ACCESS = {
  title: 'Kubernetes documentation: Controlling Access to the Kubernetes API',
  url: 'https://kubernetes.io/docs/concepts/security/controlling-access/',
};
const DEPLOYMENTS = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const REPLICASETS = {
  title: 'Kubernetes documentation: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const SCHEDULER = {
  title: 'Kubernetes documentation: Kubernetes Scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};
const ASSIGN_POD_NODE = {
  title: 'Kubernetes documentation: Assigning Pods to Nodes',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/',
};
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const SERVICES = {
  title: 'Kubernetes documentation: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const NODES = {
  title: 'Kubernetes documentation: Nodes',
  url: 'https://kubernetes.io/docs/concepts/architecture/nodes/',
};
const DEBUG_PODS = {
  title: 'Kubernetes documentation: Debug Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/',
};
const PRODUCTION = {
  title: 'Kubernetes documentation: Production environment',
  url: 'https://kubernetes.io/docs/setup/production-environment/',
};
const LEARNING = {
  title: 'Kubernetes documentation: Learning environment',
  url: 'https://kubernetes.io/docs/setup/learning-environment/',
};
const DOCKER_RESTART = {
  title: 'Docker documentation: Start containers automatically',
  url: 'https://docs.docker.com/engine/containers/start-containers-automatically/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cn101-1-3-r2-request-path',
    number: 1,
    title: 'Follow a Request to the Node',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When something looks stuck, first ask which component holds the request now. When you ask for three web Pods with a Deployment, the work passes through four hands. The API server receives the request and, if it is valid and permitted, records it in etcd. Controllers notice the missing Pods and create them from the Deployment’s template. The scheduler finds an eligible node for each unassigned Pod and records that assignment through the API. Then the kubelet on the assigned node makes sure the Pod’s containers run, using the container runtime. kubectl is a client of the Kubernetes API, so reading an existing Pod is a request to the API server: it works without logging in to the Pod’s node, and without the scheduler. A new Pod that needs placement waits for the scheduler.',
    workedExample: {
      title: 'Three web Pods, four components',
      language: 'text',
      code:
        'Request:     Deployment web, 3 replicas\n' +
        'API server:  valid and permitted -> records it in etcd\n' +
        'Controllers: create 3 Pods from the template\n' +
        'Scheduler:   assigns each unassigned Pod to an eligible node\n' +
        'Kubelet:     runs each Pod’s containers on its node',
      takeaway:
        'Each step belongs to one component, so when a request looks stuck, the first step that has not happened tells you which component to look at.',
    },
    checks: [
      {
        id: 'cn101-1-3-r2-request-path-q1',
        prompt:
          'The API server and the worker nodes are reachable, but the scheduler has stopped. You create a new Pod with a valid, permitted request, and the Pod does not name a node itself. Where does its progress stop?',
        options: [
          {
            id: 'a',
            label: 'It stays Pending, with no node assigned to it.',
            correct: true,
            explanation:
              'The API server records the valid request, but finding a node for an unassigned Pod is the scheduler’s job. Until a scheduler runs and assigns one, the Pod stays Pending without a node.',
          },
          {
            id: 'b',
            label: 'The API server refuses to record the new Pod.',
            correct: false,
            explanation:
              'The API server is still reachable, and it records a request that is valid and permitted. The stop happens later, at placement.',
          },
          {
            id: 'c',
            label: 'A kubelet picks a node and starts it without help.',
            correct: false,
            explanation:
              'A kubelet runs the containers of Pods assigned to its own node. Choosing the node for an unassigned Pod is the scheduler’s step.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_REQUEST.anchor,
    parentSectionTitle: SECTION_REQUEST.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONTROLLING_ACCESS, DEPLOYMENTS, SCHEDULER, POD_LIFECYCLE, COMPONENTS, ASSIGN_POD_NODE],
  },
  {
    id: 'cn101-1-3-r2-restart-or-replace',
    number: 2,
    title: 'Restart, Replace, or Gone',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You delete a Pod and expect it to come back. Whether it does depends on what declared it. Kubernetes recovers at two levels. If a container exits with an error and the Pod’s restart policy allows it, the kubelet starts a new container in the same Pod on the same node; if it keeps failing, the kubelet waits longer between restarts. If you delete a Pod that a ReplicaSet manages, for example one created by a Deployment, the ReplicaSet controller creates a replacement Pod with a new name, because the desired count is still not met. A standalone Pod has no controller keeping a count of it, so deleting it simply removes it. Before you delete a Pod to “restart” it, check which of these cases you are in.',
    workedExample: {
      title: 'One Pod, two kinds of recovery',
      language: 'text',
      code:
        'Container in Pod api-5d8 exits with an error\n' +
        '  -> the kubelet starts a new container in api-5d8, on the same node\n' +
        'Pod api-5d8, managed by a ReplicaSet, is deleted\n' +
        '  -> the ReplicaSet creates a Pod with a new name',
      takeaway:
        'A failed container is restarted inside its existing Pod, while a deleted managed Pod is replaced by a new one; the two recoveries happen at different levels.',
    },
    checks: [
      {
        id: 'cn101-1-3-r2-restart-or-replace-q1',
        prompt:
          'You delete a Pod named hello that you created on its own, with no Deployment. A teammate predicts it will come back. What do you see?',
        options: [
          {
            id: 'a',
            label: 'A new hello Pod appears, created by its ReplicaSet.',
            correct: false,
            explanation:
              'A ReplicaSet replaces deleted Pods that it manages. You created hello on its own, so no ReplicaSet declares that it should exist and nothing creates a replacement.',
          },
          {
            id: 'b',
            label: 'The kubelet restarts hello on the same node.',
            correct: false,
            explanation:
              'The kubelet restarts a failed container inside an existing Pod. Deleting the Pod removes it, so there is no Pod left for the kubelet to restart.',
          },
          {
            id: 'c',
            label: 'hello stays gone, since nothing declares it.',
            correct: true,
            explanation:
              'No controller keeps a count of hello, so deleting it simply removes it. In the lesson’s comparison, the ReplicaSet replaced the Pod it managed, not a standalone one.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RECOVERY.anchor,
    parentSectionTitle: SECTION_RECOVERY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_LIFECYCLE, REPLICASETS],
  },
  {
    id: 'cn101-1-3-r2-node-loss',
    number: 3,
    title: 'A Replacement Still Needs Room',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When a whole machine fails, it helps to know exactly what Kubernetes can and cannot do for you. When a node loses power, the control plane notices the missing heartbeats and marks the node unreachable. After a while the affected Pods are evicted, and a ReplicaSet creates replacements for the Pods it manages. Creating a replacement is only half of recovery. The scheduler still has to find another eligible node with capacity for it. If the remaining nodes are full, the replacement exists but stays Pending with no node assignment. When a Pod is Pending without a node, read its scheduling events and look for an unmet resource request or placement constraint.',
    workedExample: {
      title: 'One node lost, the rest full',
      language: 'text',
      code:
        'node-1   unreachable   its managed Pods are evicted\n' +
        'node-2   full\n' +
        'node-3   full\n' +
        '\n' +
        'ReplicaSet creates replacement Pods -> Pending, no node assignment',
      takeaway:
        'The ReplicaSet did its part by creating replacements, but without an eligible node with capacity the scheduler cannot place them.',
    },
    checks: [
      {
        id: 'cn101-1-3-r2-node-loss-q1',
        prompt:
          'One of three worker nodes loses power. The two others are eligible and have room. What happens to the Pods a ReplicaSet managed on the lost node once they are evicted?',
        options: [
          {
            id: 'a',
            label: 'They stay Pending until the lost node comes back.',
            correct: false,
            explanation:
              'The replacements do not wait for the lost node. Once the Pods are evicted, the ReplicaSet creates replacements, and the scheduler needs another eligible node with capacity, which this cluster has.',
          },
          {
            id: 'b',
            label: 'Replacements are created and assigned to the nodes with room.',
            correct: true,
            explanation:
              'The ReplicaSet creates replacements for the Pods it manages, and with eligible nodes that have room, the scheduler can assign them there.',
          },
          {
            id: 'c',
            label: 'The kubelet restarts their containers on the lost node.',
            correct: false,
            explanation:
              'A kubelet restart keeps a Pod on its own node. The lost node has no power, so recovery here depends on replacement Pods and free capacity elsewhere.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RECOVERY.anchor,
    parentSectionTitle: SECTION_RECOVERY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NODES, SCHEDULER, DEBUG_PODS, POD_LIFECYCLE],
  },
  {
    id: 'cn101-1-3-r2-rollout-ready',
    number: 4,
    title: 'Accepted Is Not Released',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'After you ship a new version, the question is when the release is really done. When you change a Deployment’s Pod template, for example its container image, a Deployment using the rolling update strategy shifts replicas from the old template to the new one. The API accepting your change is only the start: a new Pod can still fail to start or become ready. A readiness probe checks whether a container is ready for traffic, and a running container can still be unready. The Deployment can wait for its new replicas to become available, so watch rollout status and look at the new Pods’ readiness before you call the release complete.',
    workedExample: {
      title: 'An update that has not finished',
      language: 'text',
      code:
        'Deployment web     new image accepted by the API\n' +
        'New Pod web-7c9    container has not started\n' +
        'Rollout status     waiting for new replicas to become available',
      takeaway:
        'The API accepted the change, but a new replica has not started, so the rollout is still waiting: acceptance alone did not finish the release.',
    },
    checks: [
      {
        id: 'cn101-1-3-r2-rollout-ready-q1',
        prompt:
          'After you change your Deployment’s image, the containers of the new Pods show as Running. Does that tell you the release is complete?',
        options: [
          {
            id: 'a',
            label: 'Yes: a Running container is ready to receive traffic.',
            correct: false,
            explanation:
              'A running container can still be unready. A readiness probe checks whether a container is ready for traffic, and that is a separate signal from Running.',
          },
          {
            id: 'b',
            label: 'Yes: the API has already accepted the new template.',
            correct: false,
            explanation:
              'Acceptance only starts the rollout. A new Pod can still fail to start or become ready after the API accepts the change.',
          },
          {
            id: 'c',
            label: 'Not on its own: check rollout status and readiness.',
            correct: true,
            explanation:
              'The Deployment can wait for its new replicas to become available even when containers run. Rollout status and the new Pods’ readiness show whether that has happened.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RECOVERY.anchor,
    parentSectionTitle: SECTION_RECOVERY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, SERVICES],
  },
  {
    id: 'cn101-1-3-r2-who-operates',
    number: 5,
    title: 'Who Runs the Control Plane?',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are choosing where your team’s production cluster will run. Start with who will operate the control plane and respond when it fails; the local cluster where you learn the API does not answer that. There are three common answers. In local practice you start and remove a test cluster on your own machine; a production cluster needs its own planning for availability and changing demand. In managed production the provider operates the control plane, while workload and access decisions stay with your team, and node and upgrade duties depend on the service and mode. In self-managed production your team operates the control plane and the nodes, and plans upgrades, backups of cluster data and recovery. So before you pick a managed mode, find out which of the operating duties it leaves with your team.',
    workedExample: {
      title: 'Three places a cluster can run',
      language: 'text',
      code:
        'Local practice          you start and remove it     learn the API\n' +
        'Managed production      provider runs control plane  other duties depend on the mode\n' +
        'Self-managed production your team runs everything   plan upgrades, backups, recovery',
      takeaway:
        'Each row says who carries the operating work; in a managed mode, part of that answer depends on the service and mode you choose.',
    },
    checks: [
      {
        id: 'cn101-1-3-r2-who-operates-q1',
        prompt:
          'Your team is choosing a managed Kubernetes mode, where the provider operates the control plane. Which question should you still ask before you choose?',
        options: [
          {
            id: 'a',
            label: 'Who handles upgrades, backups and outages in this mode?',
            correct: true,
            explanation:
              'In managed production, node and upgrade duties depend on the service and mode, so you ask who handles upgrades, backups and outages before choosing.',
          },
          {
            id: 'b',
            label: 'Which of our engineers will patch the control plane?',
            correct: false,
            explanation:
              'Operating the control plane is your team’s job in self-managed production. In a managed mode the provider operates it.',
          },
          {
            id: 'c',
            label: 'Can our local practice cluster serve production instead?',
            correct: false,
            explanation:
              'A local cluster is for learning the API and observing resources. A production cluster needs its own planning for availability and changing demand.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_WHERE.anchor,
    parentSectionTitle: SECTION_WHERE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PRODUCTION, LEARNING],
  },
  {
    id: 'cn101-1-3-r2-need-orchestration',
    number: 6,
    title: 'Name the Failure Before the Platform',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your team has a working container image, and someone asks whether it should run on Kubernetes. Start with the failure or change you need to handle, not with the image. Docker restart policies can restart a container on its own host, but they do not place a replacement on a second machine when the first is gone. For a single internal report that can wait for an operator to restore it, a VM or a managed application service may be enough. For a checkout service where losing a host must trigger replacement on another host, clients need one stable address and the team ships often, Deployments and Services handle those repeated coordination tasks. Weigh that benefit against the effort of operating the cluster, and against the same capabilities on a managed application service.',
    workedExample: {
      title: 'Questions to answer for a workload',
      language: 'text',
      code:
        'If its host fails, can it wait for an operator to restore it?\n' +
        'Must a replacement start on another host on its own?\n' +
        'Do clients need one stable address while instances change?\n' +
        'How often does the team ship a new version?',
      takeaway:
        'The answers to these questions, not the fact that the workload runs in a container, decide whether orchestration is worth its operating effort.',
    },
    checks: [
      {
        id: 'cn101-1-3-r2-need-orchestration-q1',
        prompt:
          'A team’s results page runs from a container image on one server and changes a few times a year. If the server fails, people can wait until an operator restores it. What fits this workload?',
        options: [
          {
            id: 'a',
            label: 'A Kubernetes cluster, since the page runs from a container image.',
            correct: false,
            explanation:
              'A working image does not create the need. Kubernetes helps with repeated coordination such as replacement on another host; this page can wait for an operator.',
          },
          {
            id: 'b',
            label: 'A VM or a managed application service may be enough.',
            correct: true,
            explanation:
              'The page tolerates waiting for an operator, so the simpler environment covers its failure case without the operating effort of a cluster.',
          },
          {
            id: 'c',
            label: 'Docker restart policies, to move it to a second machine.',
            correct: false,
            explanation:
              'A Docker restart policy restarts a container on its own host. It does not place a replacement on a second machine when the first is gone.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DECIDE.anchor,
    parentSectionTitle: SECTION_DECIDE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [OVERVIEW, DOCKER_RESTART],
  },
];

export const CLOUD_NATIVE_101_MODULE_1_3_PACK: DailyPack = {
  id: 'cloud-native-101-module-1.3',
  title: 'What Is Kubernetes?',
  subtitle: 'Follow a request through the cluster, predict how it recovers, and decide when you need it.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.3: What Is Kubernetes?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
