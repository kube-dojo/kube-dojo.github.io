/**
 * Daily Dojo pack for Kubernetes Basics Module 1.1 (Your First Cluster), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Kubernetes Basics 1.1 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.1-first-cluster/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_ANATOMY = {
  anchor: 'section-1-anatomy-of-a-kubernetes-cluster',
  title: 'Section 1: Anatomy of a Kubernetes Cluster',
};
const SECTION_TOOL = {
  anchor: 'section-2-choosing-a-local-kubernetes-tool',
  title: 'Section 2: Choosing a Local Kubernetes Tool',
};
const SECTION_KUBECONFIG = {
  anchor: 'section-3-read-kubeconfig-before-changing-context',
  title: 'Section 3: Read kubeconfig before changing context',
};
const SECTION_CHECK = {
  anchor: 'walk-through-one-cluster-check',
  title: 'Walk through one cluster check',
};
const SECTION_LAYER = {
  anchor: 'section-5-identify-the-failing-layer',
  title: 'Section 5: Identify the failing layer',
};

const COMPONENTS = {
  title: 'Kubernetes documentation: Kubernetes Components',
  url: 'https://kubernetes.io/docs/concepts/overview/components/',
};
const DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const REPLICASET = {
  title: 'Kubernetes documentation: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const KUBE_SCHEDULER = {
  title: 'Kubernetes documentation: Kubernetes Scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const KIND_QUICK_START = { title: 'kind documentation: Quick Start', url: 'https://kind.sigs.k8s.io/docs/user/quick-start/' };
const KIND_CONFIGURATION = {
  title: 'kind documentation: Configuration',
  url: 'https://kind.sigs.k8s.io/docs/user/configuration/',
};
const TOPOLOGY_SPREAD = {
  title: 'Kubernetes documentation: Pod Topology Spread Constraints',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/',
};
const KUBECONFIG = {
  title: 'Kubernetes documentation: Organizing Cluster Access Using kubeconfig Files',
  url: 'https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/',
};
const KUBECONFIG_API = {
  title: 'Kubernetes reference: kubeconfig (v1)',
  url: 'https://kubernetes.io/docs/reference/config-api/kubeconfig.v1/',
};
const KUBECTL_CONFIG = {
  title: 'kubectl reference: kubectl config',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_config/',
};
const KUBECTL_USE_CONTEXT = {
  title: 'kubectl reference: kubectl config use-context',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_config/kubectl_config_use-context/',
};
const KUBECTL_VERSION = {
  title: 'kubectl reference: kubectl version',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_version/',
};
const KUBECTL_VERSION_SOURCE = {
  title: 'kubectl v0.37.3 source: version command',
  url: 'https://raw.githubusercontent.com/kubernetes/kubectl/v0.37.3/pkg/cmd/version/version.go',
};
const KUBECTL_GET = {
  title: 'kubectl reference: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const KUBECTL_CLUSTER_INFO = {
  title: 'kubectl reference: kubectl cluster-info',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_cluster-info/',
};
const NODE_STATUS = {
  title: 'Kubernetes documentation: Node Status',
  url: 'https://kubernetes.io/docs/reference/node/node-status/',
};
const NODES = { title: 'Kubernetes documentation: Nodes', url: 'https://kubernetes.io/docs/concepts/architecture/nodes/' };
const STATIC_PODS = {
  title: 'Kubernetes documentation: Create static Pods',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/static-pods/',
};
const DEBUG_CLUSTER = {
  title: 'Kubernetes documentation: Troubleshooting Clusters',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/',
};
const KUBECTL_PRINTERS = {
  title: 'Kubernetes v1.37.0 source: kubectl table printers',
  url: 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/printers/internalversion/printers.go',
};
const KIND_DOCKER_PROVIDER = {
  title: 'kind v0.33.0 source: Docker provider',
  url: 'https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/providers/docker/provider.go',
};
const DOCKER_PORT = {
  title: 'Docker CLI reference: docker container port',
  url: 'https://docs.docker.com/reference/cli/docker/container/port/',
};
const DOCKER_VERSION = {
  title: 'Docker CLI reference: docker version',
  url: 'https://docs.docker.com/reference/cli/docker/version/',
};
const DOCKER_CONTEXTS = {
  title: 'Docker documentation: Docker contexts',
  url: 'https://docs.docker.com/engine/manage-resources/contexts/',
};
const DOCKER_STOP = {
  title: 'Docker CLI reference: docker container stop',
  url: 'https://docs.docker.com/reference/cli/docker/container/stop/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-1-r2-who-has-the-work',
    number: 1,
    title: 'Who Has the Work When the Scheduler Stops',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your scheduler stops, and you need to know which Pods wait on it. The API server exposes the Kubernetes API. Controllers reconcile observed state with the requested state: the Deployment controller manages ReplicaSets, and the ReplicaSet controller maintains the requested Pod count. The scheduler watches for Pods without a node assignment and selects a node for each one it can place. The kubelet watches for Pods assigned to its node and works with the container runtime to run their containers. So a Pod’s assignment tells you who has work to do. A Pending Pod with no node needs a scheduling decision. A Pod can also stay Pending after it has a node, for example while its image downloads; that work belongs to the kubelet and runtime on its node.',
    workedExample: {
      title: 'Three Pods, three owners of the next step',
      language: 'text',
      code:
        'Pod A   Pending   no node yet          next: a scheduling decision\n' +
        'Pod B   Pending   node assigned,       next: the kubelet and runtime\n' +
        '                  image downloading          on that node\n' +
        'Pod C   Running   node assigned        no scheduler decision needed',
      takeaway:
        'A and B both show Pending, but A is the one waiting for the scheduler; B is waiting on its node, and C already has its assignment.',
    },
    checks: [
      {
        id: 'k8s-basics-1-1-r2-who-has-the-work-q1',
        prompt:
          'The API server and controllers are healthy, but the scheduler is down. You submit a Deployment with one replica and no existing Pods. What happens?',
        options: [
          {
            id: 'a',
            label: 'The API rejects the Deployment until the scheduler returns.',
            correct: false,
            explanation:
              'The API can store your Deployment while the scheduler is down; the scheduler matters later, when your Pod needs a node.',
          },
          {
            id: 'b',
            label: 'Its Pod is created and waits for a node assignment.',
            correct: true,
            explanation:
              'The API can store your Deployment, and the controllers can create its Pod object. Selecting a node is the scheduler’s job, so your Pod waits for an assignment.',
          },
          {
            id: 'c',
            label: 'No Pod object exists until the scheduler returns.',
            correct: false,
            explanation:
              'Creating the Pod object is the controllers’ work, and yours are healthy. What waits for the scheduler is your Pod’s node assignment.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-1-r2-who-has-the-work-q2',
        prompt:
          'The scheduler stops. Two Pods show Pending: one has no node yet, and the other has a node and is waiting for its image. Which one needs the scheduler to return?',
        options: [
          {
            id: 'a',
            label: 'The Pod that has no node assigned yet.',
            correct: true,
            explanation:
              'Your unassigned Pod still needs a scheduling decision; the other already has its node.',
          },
          {
            id: 'b',
            label: 'The Pod on a node, waiting for its image.',
            correct: false,
            explanation:
              'Your other Pod already has a node, so its container startup is work for the kubelet and runtime there, not the scheduler.',
          },
          {
            id: 'c',
            label: 'Both of them, since both show Pending.',
            correct: false,
            explanation:
              'A Pod can stay Pending after it gets a node, so you read the assignment instead: the Pod without one waits for the scheduler.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ANATOMY.anchor,
    parentSectionTitle: SECTION_ANATOMY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [COMPONENTS, DEPLOYMENT, REPLICASET, KUBE_SCHEDULER, POD_LIFECYCLE],
  },
  {
    id: 'k8s-basics-1-1-r2-nodes-for-the-test',
    number: 2,
    title: 'Pick the Nodes Your Test Needs',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want to test something on a local kind cluster and have to decide how many nodes it needs. kind runs each Kubernetes node as a container on your machine. A single-node cluster can serve the API and run Pods, which is enough to check whether the API accepts a manifest. The topology follows what you need to observe. Behavior that depends on placement across nodes needs workers, which kind’s node configuration adds. Extra nodes alone do not impose a placement rule, though, so your placement test still has to look at which node each replica actually runs on. One limit stays too. All the node containers still share a host, so shutting down that host takes the whole local cluster offline.',
    workedExample: {
      title: 'A kind configuration with two workers',
      language: 'yaml',
      code:
        'kind: Cluster\n' +
        'apiVersion: kind.x-k8s.io/v1alpha4\n' +
        'nodes:\n' +
        '  - role: control-plane\n' +
        '  - role: worker\n' +
        '  - role: worker',
      takeaway:
        'This configuration gives a placement test two workers to compare, but it does not decide where replicas go, so the test still checks where each one runs.',
    },
    checks: [
      {
        id: 'k8s-basics-1-1-r2-nodes-for-the-test-q1',
        prompt:
          'One test checks whether the API accepts a manifest. Another checks whether two replicas land on separate nodes. Which test needs a kind cluster with two workers?',
        options: [
          {
            id: 'a',
            label: 'The test of where replicas land.',
            correct: true,
            explanation:
              'Your placement test needs more than one worker to place replicas on, while a single node is enough for your API test.',
          },
          {
            id: 'b',
            label: 'The test of manifest acceptance.',
            correct: false,
            explanation:
              'A single-node cluster can serve the API, so it can show you whether a manifest is accepted. Your placement test is the one that needs workers.',
          },
          {
            id: 'c',
            label: 'Both tests, acceptance and placement.',
            correct: false,
            explanation:
              'Your API test runs on a single node. Workers matter for the test whose behavior depends on placement across nodes.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-1-r2-nodes-for-the-test-q2',
        prompt:
          'You create a kind cluster with two workers and deploy two replicas to it, and both are Ready. Have you shown that they run on different workers?',
        options: [
          {
            id: 'a',
            label: 'Yes: two workers give each replica its own node.',
            correct: false,
            explanation:
              'Creating extra nodes does not impose a placement rule, so both of your replicas could still land on one worker.',
          },
          {
            id: 'b',
            label: 'Yes: two Ready replicas show the placement worked.',
            correct: false,
            explanation:
              'Being Ready does not tell you which node a replica is on, so your placement test still needs evidence of where each replica landed.',
          },
          {
            id: 'c',
            label: 'Not yet: where each replica runs is still unknown.',
            correct: true,
            explanation:
              'Extra workers make spreading possible but do not require it. Where each replica actually runs is the evidence your test needs.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_TOOL.anchor,
    parentSectionTitle: SECTION_TOOL.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [KIND_QUICK_START, KIND_CONFIGURATION, TOPOLOGY_SPREAD],
  },
  {
    id: 'k8s-basics-1-1-r2-which-context-answered',
    number: 3,
    title: 'Which Context Answered',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your kubeconfig holds more than one cluster, and you need to know which one answered a request. A kubeconfig groups connection details. A cluster entry supplies the API server address and trust information, a user entry describes credentials, and a context selects a named cluster and user, with an optional default namespace. The current context supplies the default: if kind-compare is current, a request without --context uses its server and credentials. --context overrides that for one request. kubectl config use-context changes the selection stored in the kubeconfig file, so later commands follow it. A context changes the server, not the kubectl executable, which is why you read the client and server version lines separately. A server version that matches the other cluster is a reason to check the selected context before you recreate anything.',
    workedExample: {
      title: 'One file, two contexts',
      language: 'text',
      code:
        'kind-compare is current\n' +
        'kubectl get nodes                          kind-compare answers\n' +
        'kubectl get nodes --context kind-first     kind-first answers\n' +
        'kubectl get nodes                          kind-compare answers\n' +
        'kubectl config use-context kind-first\n' +
        'kubectl get nodes                          kind-first answers',
      takeaway:
        '--context sent one request elsewhere and left the default alone, while use-context changed the stored selection, so the next request followed it.',
    },
    checks: [
      {
        id: 'k8s-basics-1-1-r2-which-context-answered-q1',
        prompt:
          'Your kubeconfig holds two kind clusters on different Kubernetes versions. A request you meant for the newer cluster reports the older server version. What do you check first?',
        options: [
          {
            id: 'a',
            label: 'The newer cluster, to see if it needs recreating.',
            correct: false,
            explanation:
              'Recreating the newer cluster does not help you if your request went to the other cluster. A server version that matches the other cluster is a reason to check the selected context first.',
          },
          {
            id: 'b',
            label: 'The context the request used, and its cluster.',
            correct: true,
            explanation:
              'A request without --context uses the current context’s server, and --context selects another one for that request. If the context your request used selects the older cluster, the reply you see comes from it.',
          },
          {
            id: 'c',
            label: 'The kubectl executable that sent the request.',
            correct: false,
            explanation:
              'The context picks the server, not the client binary, which is why you read the client and server version lines separately. Your unexpected version is on the server line.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_KUBECONFIG.anchor,
    parentSectionTitle: SECTION_KUBECONFIG.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      KUBECONFIG,
      KUBECONFIG_API,
      KUBECTL_USE_CONTEXT,
      KIND_QUICK_START,
      KUBECTL_VERSION,
      KUBECTL_VERSION_SOURCE,
      KIND_CONFIGURATION,
      KUBECTL_CONFIG,
    ],
  },
  {
    id: 'k8s-basics-1-1-r2-read-a-new-cluster',
    number: 4,
    title: 'Read a New Cluster Before Using It',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You just created a kind cluster and want to know whether it is ready for your workload. A successful kind create cluster does not test your workload, so the node and system Pod lists come first and the workload check after them. Each check answers its own question. docker port shows the host port Docker published for the node’s API server. kubectl cluster-info shows an API response for the selected context, and its port agrees with Docker’s mapping. A successful API request shows that your selected destination is reachable with the credentials you used. kubectl get nodes lists the nodes with readiness in the STATUS column, and a Ready node is evidence that Kubernetes sees it as healthy and ready to accept Pods. The API answer and the node’s readiness are separate signals, so you inspect them separately.',
    workedExample: {
      title: 'Three checks on a new node',
      language: 'text',
      code:
        'docker port            127.0.0.1:49153 published for the API server\n' +
        'kubectl cluster-info   API response at https://127.0.0.1:49153\n' +
        'kubectl get nodes      one node, STATUS Ready',
      takeaway:
        'The matching ports show the selected context reaches this node’s API, and the Ready status is separate evidence that the node can accept Pods.',
    },
    checks: [
      {
        id: 'k8s-basics-1-1-r2-read-a-new-cluster-q1',
        prompt:
          'You just created a kind cluster. Which check tells you whether Kubernetes sees the node as healthy and able to accept Pods?',
        options: [
          {
            id: 'a',
            label: 'docker port, reading the node’s published API port.',
            correct: false,
            explanation:
              'docker port shows you the host port Docker published for the node’s API server. It does not show you how Kubernetes sees your node.',
          },
          {
            id: 'b',
            label: 'kubectl cluster-info, reading the API address.',
            correct: false,
            explanation:
              'An API response shows you that your selected destination is reachable. Whether your node can accept Pods is a separate signal.',
          },
          {
            id: 'c',
            label: 'kubectl get nodes, reading its STATUS column.',
            correct: true,
            explanation:
              'The STATUS column shows you readiness, and a Ready node is evidence that Kubernetes sees it as healthy and ready to accept Pods.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CHECK.anchor,
    parentSectionTitle: SECTION_CHECK.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      KIND_QUICK_START,
      NODE_STATUS,
      KUBECONFIG,
      NODES,
      KUBECTL_GET,
      STATIC_PODS,
      DOCKER_PORT,
      KIND_DOCKER_PROVIDER,
      KUBECTL_CLUSTER_INFO,
      KIND_CONFIGURATION,
      KUBECTL_PRINTERS,
      DEBUG_CLUSTER,
    ],
  },
  {
    id: 'k8s-basics-1-1-r2-find-the-failing-layer',
    number: 5,
    title: 'Find the Failing Layer',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Something in your local kind cluster fails, and you want to find the failing layer before you change anything. A local kind cluster has layers: Docker runs the node containers, your kubeconfig selects the API destination, and Kubernetes reports whether each node is ready. When Docker reports a client version but cannot reach its server, the client version only tells you that the Docker client ran, so the selected Docker context and the local engine come first. When the node is running but a kubectl request fails or shows an unexpected version, the current context and its server address come first, compared with the Docker port mapping. When the API answers but a node shows NotReady, kubectl describe node shows you its conditions. A stopped node can make its API unreachable, so a connection error calls for checking the Docker state and the API destination separately.',
    workedExample: {
      title: 'Symptom, then layer',
      language: 'text',
      code:
        'Docker client answers, server does not   Docker context and engine\n' +
        'Node running, kubectl request fails      current context and server\n' +
        'API answers, node is NotReady            kubectl describe node',
      takeaway:
        'Each symptom points at one layer, so the first check is the one for that layer, not a fix to the cluster.',
    },
    checks: [
      {
        id: 'k8s-basics-1-1-r2-find-the-failing-layer-q1',
        prompt:
          'Docker reports a client version but cannot reach its server. kind shows the same connection error before any node starts. What do you check first?',
        options: [
          {
            id: 'a',
            label: 'The selected Docker context, and whether its engine runs.',
            correct: true,
            explanation:
              'A client version only tells you that the Docker client ran. With no node started, there is no Kubernetes API to query yet, so Docker is the layer in question.',
          },
          {
            id: 'b',
            label: 'The current kubeconfig context, and the Docker port mapping.',
            correct: false,
            explanation:
              'That comparison fits a running node whose kubectl request fails. In your case no node has started, so there is no API destination to check yet.',
          },
          {
            id: 'c',
            label: 'The node’s conditions, read with kubectl describe node.',
            correct: false,
            explanation:
              'Node conditions need an API that answers and a node that exists, and your kind run failed before any node started.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-1-r2-find-the-failing-layer-q2',
        prompt:
          'The API answers your request, but kubectl get nodes shows the node as NotReady. What do you check next?',
        options: [
          {
            id: 'a',
            label: 'The context kubectl used, and its server address.',
            correct: false,
            explanation:
              'The API already answered, so your request reached a server. The problem the reply shows you is the node’s readiness.',
          },
          {
            id: 'b',
            label: 'The node’s conditions, read with kubectl describe node.',
            correct: true,
            explanation:
              'With the API answering, the node is the layer in question, and kubectl describe node shows you the conditions behind its status.',
          },
          {
            id: 'c',
            label: 'The Docker engine that runs the node, and its context.',
            correct: false,
            explanation:
              'The Docker check fits a client that cannot reach its engine before any node starts. Your API answered, so the node’s readiness is the layer in question.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LAYER.anchor,
    parentSectionTitle: SECTION_LAYER.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      KIND_QUICK_START,
      NODE_STATUS,
      KUBECONFIG,
      DOCKER_VERSION,
      DOCKER_CONTEXTS,
      KUBECTL_VERSION,
      DOCKER_PORT,
      KUBECTL_PRINTERS,
      KIND_CONFIGURATION,
      DOCKER_STOP,
      KIND_DOCKER_PROVIDER,
    ],
  },
];

export const KUBERNETES_BASICS_MODULE_1_1_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.1',
  title: 'Your First Cluster',
  subtitle: 'Tell who has the work, pick the nodes a test needs, and find which context and which layer answered.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.1: Your First Cluster',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
