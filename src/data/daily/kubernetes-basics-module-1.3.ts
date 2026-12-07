/**
 * Daily Dojo pack for Kubernetes Basics Module 1.3 (Pods), written to docs/daily-dojo/pack-spec.md
 * (#2278, #4143). One unit per practised idea, in lesson order. Every idea, example, correct option and
 * explanation rests on SUPPORTED claims of the accepted Kubernetes Basics 1.3 claim set; the
 * unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.3-pods/';
const LAB_ID = 'Hands-On Exercise: Debug a web logger';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-debug-a-web-logger`;

const SECTION_SANDBOX = {
  anchor: 'from-containers-to-pods-the-sandbox-boundary',
  title: 'From Containers to Pods: The Sandbox Boundary',
};
const SECTION_LIFECYCLE = {
  anchor: 'lifecycle-conditions-and-health-signals',
  title: 'Lifecycle, Conditions, and Health Signals',
};
const SECTION_MANIFESTS = {
  anchor: 'writing-declarative-pod-manifests',
  title: 'Writing declarative Pod manifests',
};
const SECTION_SCHEDULING = {
  anchor: 'scheduling-resources-and-quality-of-service',
  title: 'Scheduling, resources and Quality of Service',
};
const SECTION_STORAGE = {
  anchor: 'multi-container-patterns-storage-and-security',
  title: 'Multi-container patterns, storage and security',
};
const SECTION_DIAGNOSING = {
  anchor: 'diagnosing-pod-failures-without-guessing',
  title: 'Diagnosing Pod failures without guessing',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const PODS = { title: 'Kubernetes documentation: Pods', url: 'https://kubernetes.io/docs/concepts/workloads/pods/' };
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes documentation: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const VOLUMES = { title: 'Kubernetes documentation: Volumes', url: 'https://kubernetes.io/docs/concepts/storage/volumes/' };
const PERSISTENT_VOLUMES = {
  title: 'Kubernetes documentation: Persistent Volumes',
  url: 'https://kubernetes.io/docs/concepts/storage/persistent-volumes/',
};
const OBJECT_NAMES = {
  title: 'Kubernetes documentation: Object Names and IDs',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/names/',
};
const DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const DECLARATIVE_CONFIG = {
  title: 'Kubernetes documentation: Declarative Management of Kubernetes Objects Using Configuration Files',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/',
};
const KUBECTL_RUN = {
  title: 'kubectl reference: kubectl run',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_run/',
};
const RESOURCES = {
  title: 'Kubernetes documentation: Resource Management for Pods and Containers',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const ASSIGN_POD_NODE = {
  title: 'Kubernetes documentation: Assigning Pods to Nodes',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/',
};
const DEBUG_RUNNING_POD = {
  title: 'Kubernetes documentation: Debug Running Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
};
const IMAGES = { title: 'Kubernetes documentation: Images', url: 'https://kubernetes.io/docs/concepts/containers/images/' };
const KUBECTL_GET = {
  title: 'kubectl reference: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const KUBECTL_DESCRIBE = {
  title: 'kubectl reference: kubectl describe',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/',
};
const KUBECTL_LOGS = {
  title: 'kubectl reference: kubectl logs',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/',
};
const ASSIGN_MEMORY = {
  title: 'Kubernetes documentation: Assign Memory Resources to Containers and Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/',
};
const BIND_MAN = { title: 'Linux manual page: bind(2)', url: 'https://man7.org/linux/man-pages/man2/bind.2.html' };
const NETWORK_NAMESPACES_MAN = {
  title: 'Linux manual page: network_namespaces(7)',
  url: 'https://man7.org/linux/man-pages/man7/network_namespaces.7.html',
};
const BASH_MAN = { title: 'Linux manual page: bash(1)', url: 'https://man7.org/linux/man-pages/man1/bash.1.html' };
const SIGNAL_MAN = { title: 'Linux manual page: signal(7)', url: 'https://man7.org/linux/man-pages/man7/signal.7.html' };
const CORE_TYPES = {
  title: 'Kubernetes API v0.37.0 source: core/v1 types',
  url: 'https://raw.githubusercontent.com/kubernetes/api/v0.37.0/core/v1/types.go',
};
const CRI_API = {
  title: 'Kubernetes CRI API v0.37.0 source: runtime service definition',
  url: 'https://raw.githubusercontent.com/kubernetes/cri-api/v0.37.0/pkg/apis/runtime/v1/api.proto',
};
const KUBERUNTIME_MANAGER = {
  title: 'Kubernetes v1.37.0 source: kubelet runtime manager',
  url: `${K8S_SOURCE}/pkg/kubelet/kuberuntime/kuberuntime_manager.go`,
};
const KUBERUNTIME_CONTAINER = {
  title: 'Kubernetes v1.37.0 source: kubelet container runtime manager',
  url: `${K8S_SOURCE}/pkg/kubelet/kuberuntime/kuberuntime_container.go`,
};
const KUBELET_PODS = {
  title: 'Kubernetes v1.37.0 source: kubelet Pods',
  url: `${K8S_SOURCE}/pkg/kubelet/kubelet_pods.go`,
};
const IMAGE_MANAGER = {
  title: 'Kubernetes v1.37.0 source: kubelet image manager',
  url: `${K8S_SOURCE}/pkg/kubelet/images/image_manager.go`,
};
const IMAGE_TYPES = {
  title: 'Kubernetes v1.37.0 source: kubelet image errors',
  url: `${K8S_SOURCE}/pkg/kubelet/images/types.go`,
};
const ENDPOINTSLICE_UTILS = {
  title: 'Kubernetes v1.37.0 source: EndpointSlice utilities',
  url: `${K8S_SOURCE}/staging/src/k8s.io/endpointslice/utils.go`,
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-3-r1-one-pod-one-network',
    number: 1,
    title: 'One Pod, One Network',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'You are adding a helper container to a Pod that already runs a web server, and you need to know how the two will reach each other. After the scheduler binds a Pod to a node, the kubelet asks the container runtime to set up a Pod sandbox before it starts the application containers. Containers in an ordinary Pod share the network namespace, so they reach each other through localhost, while each keeps its own filesystem. To share files, both containers mount the same volume. Because they share the network namespace, two processes in the Pod that listen on the same TCP address and port, without socket sharing, compete for the same socket address, and the second bind fails with an address-in-use error.',
    workedExample: {
      title: 'A web server and a helper in one Pod',
      language: 'text',
      code:
        'web container      listens on port 80\n' +
        'helper container   requests http://localhost:80  ->  answered by the web container\n' +
        'helper container   tries to listen on port 80    ->  address-in-use error',
      takeaway:
        'Both containers use one network namespace, so loopback reaches the neighbour, and the helper\'s bind on the web server\'s port fails.',
    },
    checks: [
      {
        id: 'k8s-basics-1-3-r1-one-pod-one-network-q1',
        prompt:
          "In one ordinary Pod, the web container listens on TCP port 80. A helper container in the same Pod then tries to listen on that same address and port, without socket sharing. What happens to the helper's listener?",
        options: [
          {
            id: 'a',
            label: 'It listens too, as each container has its own filesystem',
            correct: false,
            explanation:
              'Each container does keep its own filesystem, but the containers share one network namespace, so the two processes compete for the same socket address.',
          },
          {
            id: 'b',
            label: 'It listens too, as each container has its own network',
            correct: false,
            explanation:
              'Containers in an ordinary Pod share the network namespace. That shared namespace is also why they can reach each other through localhost.',
          },
          {
            id: 'c',
            label: 'Its bind fails, as the shared network already uses it',
            correct: true,
            explanation:
              'The two processes share the same network namespace and compete for the same socket address, so the second bind fails with an address-in-use error.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SANDBOX.anchor,
    parentSectionTitle: SECTION_SANDBOX.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PODS, VOLUMES, KUBERUNTIME_MANAGER, BIND_MAN, NETWORK_NAMESPACES_MAN],
  },
  {
    id: 'k8s-basics-1-3-r1-running-is-not-ready',
    number: 2,
    title: 'Running Is Not the Same as Ready',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your web Pod shows Running, and you need to know whether it gets traffic and whether anything will restart it. Running means the Pod is bound to a node, its containers have been created, and at least one is running or starting or restarting. Conditions give the detail the phase omits: a Pod can be Running with Ready=False while a web application opens its database connections and fails its readiness probe. A liveness probe detects a condition that restarting can fix, such as a deadlocked server; when it reaches its failure threshold, the container is killed and the restart policy applies. A readiness probe asks whether the container can serve traffic now; for ordinary Services, a Pod that becomes unready ceases to be an eligible backend for new traffic.',
    workedExample: {
      title: 'A web Pod during a database migration',
      language: 'text',
      code:
        'phase       Running        condition  Ready=False\n' +
        'liveness    succeeds   ->  the container keeps running\n' +
        'readiness   fails      ->  not an eligible backend for new Service traffic',
      takeaway:
        'Readiness keeps new Service traffic away while the container keeps running, and a restart would not complete the migration.',
    },
    checks: [
      {
        id: 'k8s-basics-1-3-r1-running-is-not-ready-q1',
        prompt:
          'Your web Pod is Running. During a database migration, its liveness probe succeeds while its readiness probe fails. What happens to the container and to new traffic from an ordinary Service?',
        options: [
          {
            id: 'a',
            label: 'The container is restarted, and new Service traffic waits',
            correct: false,
            explanation:
              'Restarting follows a failed liveness probe, and liveness succeeds here. Readiness failure by itself leaves the existing container running.',
          },
          {
            id: 'b',
            label: 'The container keeps running but gets no new Service traffic',
            correct: true,
            explanation:
              'Readiness failure by itself leaves the existing container running, and the unready Pod is not an eligible backend for new traffic from an ordinary Service.',
          },
          {
            id: 'c',
            label: 'The Pod stops running and goes back to the Pending phase',
            correct: false,
            explanation:
              'Conditions carry the detail the phase omits: a Pod can be Running with Ready=False while its readiness probe fails.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-3-r1-running-is-not-ready-q2',
        prompt:
          'Your application finished starting long ago, and its liveness probe tests the database connection. The process is healthy but waits for the database, and the liveness probe reaches its failure threshold. What happens?',
        options: [
          {
            id: 'a',
            label: 'The container is killed, and the restart policy applies',
            correct: true,
            explanation:
              'A failed liveness probe can restart a healthy process that is waiting for a dependency, which is why a dependency check fits readiness.',
          },
          {
            id: 'b',
            label: 'The Pod is marked unready, and the container keeps running',
            correct: false,
            explanation:
              'Marking the container unready is what a failing readiness probe does. When a liveness probe reaches its failure threshold, the container is killed and the restart policy applies.',
          },
          {
            id: 'c',
            label: 'The probe passes, because the process itself is healthy',
            correct: false,
            explanation:
              'The probe tests the database, so a healthy process waiting for it can still fail the probe, and a failed liveness probe can restart it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LIFECYCLE.anchor,
    parentSectionTitle: SECTION_LIFECYCLE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_LIFECYCLE, PROBES, ENDPOINT_SLICES, ENDPOINTSLICE_UTILS],
  },
  {
    id: 'k8s-basics-1-3-r1-change-the-template',
    number: 3,
    title: 'Change the Template, Not the Pod',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'A Deployment created your web Pod, and you want a fix to survive the next time that Pod is replaced. An imperative command asks the API to do something now. A declarative manifest records the desired object in YAML so your team can review and reapply it. A controller creates replacement Pods based on its workload specification, including its Pod template, and an edit made only to a running Pod never updates that template. The API allows image updates on an existing Pod and restricts most other spec changes, such as changing the volumes. A change to a Deployment\'s Pod template creates a replacement rollout and keeps that template available for later replacement Pods. A temporary Pod from kubectl run suits a disposable connectivity test; the intended production configuration belongs in the reviewed manifest and controller template, so replacements inherit the same settings.',
    workedExample: {
      title: 'An image fixed in the wrong place',
      language: 'text',
      code:
        'Deployment Pod template   image app:v1\n' +
        'running Pod               image updated in place to app:v2\n' +
        'replacement Pod           created from the template  ->  image app:v1',
      takeaway:
        'The in-place edit changed one running Pod, and the replacement came from the unchanged template, so the fix did not carry over.',
    },
    checks: [
      {
        id: 'k8s-basics-1-3-r1-change-the-template-q1',
        prompt:
          'A Deployment created your web Pod. You want each replacement Pod it creates later to start with a corrected image. Where does the change belong?',
        options: [
          {
            id: 'a',
            label: 'In the running Pod the Deployment created',
            correct: false,
            explanation:
              'The API allows an image update on an existing Pod, but an edit made only to a running Pod never updates the Pod template that replacements are created from.',
          },
          {
            id: 'b',
            label: 'In a separate Pod made with kubectl run',
            correct: false,
            explanation:
              "A temporary Pod from kubectl run suits a disposable connectivity test. The controller creates replacement Pods from its own Pod template, so the corrected image belongs there.",
          },
          {
            id: 'c',
            label: 'In the Pod template of the Deployment',
            correct: true,
            explanation:
              "A controller creates replacement Pods from its Pod template, and a change to a Deployment's Pod template stays available for later replacement Pods. Keeping it in the reviewed manifest lets replacements inherit it.",
          },
        ],
      },
    ],
    parentAnchor: SECTION_MANIFESTS.anchor,
    parentSectionTitle: SECTION_MANIFESTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PODS, DECLARATIVE_CONFIG, DEPLOYMENT, KUBECTL_RUN],
  },
  {
    id: 'k8s-basics-1-3-r1-one-node-must-fit',
    number: 4,
    title: 'One Node Has to Fit the Pod',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your new Pod stays Pending although the cluster seems to have room, and you want to know why. Scheduling checks each eligible node against the Pod\'s requested resources and placement rules. It accounts for requests on each node: a Pod requesting more memory than any eligible node can fit stays unscheduled, even if the cluster has enough capacity in aggregate, and a lightly used node can still lack room for the new request. The scheduler places Pods from requests, even when actual use is lower. Under a hard Pod anti-affinity rule, a replica can stay unscheduled if too few hosts qualify, while a preference lets the scheduler consider an occupied host.',
    workedExample: {
      title: 'Memory spread across three nodes',
      language: 'text',
      code:
        'node-a    3 GiB of memory not yet requested\n' +
        'node-b    3 GiB of memory not yet requested\n' +
        'node-c    3 GiB of memory not yet requested, lightly used right now\n' +
        'new Pod   requests 4 GiB  ->  Pending',
      takeaway:
        'The request has to fit on one eligible node, so 9 GiB spread across three nodes leaves a 4 GiB request unscheduled.',
    },
    checks: [
      {
        id: 'k8s-basics-1-3-r1-one-node-must-fit-q1',
        prompt:
          'Three eligible nodes each have 3 GiB of memory that no Pod has requested, 9 GiB in total, and one of them is lightly used right now. A new Pod with no placement rules requests 4 GiB of memory. What happens to it?',
        options: [
          {
            id: 'a',
            label: 'It is placed, as 9 GiB are unrequested in total',
            correct: false,
            explanation:
              'The scheduler accounts for requests on each node, so the Pod stays unscheduled even though the cluster has enough capacity in aggregate.',
          },
          {
            id: 'b',
            label: 'It stays Pending, as no single node has room',
            correct: true,
            explanation:
              'Each node has 3 GiB unrequested, and the scheduler needs one eligible node that can fit the whole 4 GiB request.',
          },
          {
            id: 'c',
            label: 'It is placed on the node that is lightly used',
            correct: false,
            explanation:
              'The scheduler places Pods from requests, even when actual use is lower, so a lightly used node can still lack room for the new request.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-3-r1-one-node-must-fit-q2',
        prompt:
          'A Deployment asks for three web replicas. Exactly two nodes are eligible, and a hard Pod anti-affinity rule permits one matching replica per host. What happens to the third replica?',
        options: [
          {
            id: 'a',
            label: 'It stays Pending, as no qualifying host is left',
            correct: true,
            explanation:
              'Each eligible host already runs one matching replica, and the hard rule permits one per host, so the third Pod stays unscheduled.',
          },
          {
            id: 'b',
            label: 'It shares a host with one of the other two replicas',
            correct: false,
            explanation:
              'Considering an occupied host is what a preference allows. Under the hard rule, the third Pod stays unscheduled.',
          },
          {
            id: 'c',
            label: 'It runs on the host with the lowest actual use',
            correct: false,
            explanation:
              'The scheduler places Pods from requests, even when actual use is lower, and the hard rule rules out both occupied hosts.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SCHEDULING.anchor,
    parentSectionTitle: SECTION_SCHEDULING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RESOURCES, ASSIGN_POD_NODE, DEPLOYMENT, DEBUG_RUNNING_POD],
  },
  {
    id: 'k8s-basics-1-3-r1-how-long-files-last',
    number: 5,
    title: 'How Long Shared Files Last',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Your web Pod serves a page that a helper container writes into a shared volume, and you need to know which events the page survives. Storage follows the lifetime of the data. A fresh container has a fresh writable layer. An emptyDir survives a container restart and goes away when Kubernetes removes the Pod from its node. A PersistentVolume has a lifecycle independent of an individual Pod. So the useful question is which event the data has to outlast: a container restart inside the same Pod, or the replacement Pod that a Deployment creates after a node loss, which starts with a fresh volume.',
    workedExample: {
      title: 'Two recoveries compared',
      language: 'text',
      code:
        'web container restart   same Pod, same emptyDir      ->  page still served\n' +
        'node loss               replacement Pod, new volume  ->  no page until it is written again',
      takeaway:
        'The original Pod kept its emptyDir across the container restart, and the replacement Pod had a fresh volume, so the page did not follow it.',
    },
    checks: [
      {
        id: 'k8s-basics-1-3-r1-how-long-files-last-q1',
        prompt:
          'A Deployment runs your web Pod. The page it serves was written once, and it needs to be served again after a node loss, when the Deployment creates a replacement Pod. Where should the page be stored?',
        options: [
          {
            id: 'a',
            label: "In an emptyDir shared by the Pod's containers",
            correct: false,
            explanation:
              'An emptyDir survives a container restart and goes away when Kubernetes removes the Pod from its node. The replacement Pod starts with a fresh volume.',
          },
          {
            id: 'b',
            label: 'In a PersistentVolume the containers mount',
            correct: true,
            explanation:
              'A PersistentVolume has a lifecycle independent of an individual Pod, so a file that has to survive Pod replacement fits there.',
          },
          {
            id: 'c',
            label: "In the writer container's own writable layer",
            correct: false,
            explanation:
              'A fresh container has a fresh writable layer, so the file would not carry over to the containers of the replacement Pod.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STORAGE.anchor,
    parentSectionTitle: SECTION_STORAGE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [VOLUMES, PERSISTENT_VOLUMES, DEPLOYMENT, PODS, OBJECT_NAMES, CORE_TYPES],
  },
  {
    id: 'k8s-basics-1-3-r1-last-step-that-ran',
    number: 6,
    title: 'The Last Step That Ran',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your Pod keeps failing, and you need to choose where to look first. kubectl get pod finds the Pod, and kubectl describe pod shows its conditions, container states and Events; the signal that matches the last step that reached execution points to the next check. ErrImagePull or ImagePullBackOff means the kubelet failed to pull the image, so there are no logs from that failed start, and the Events for that attempt hold the pull error. CrashLoopBackOff means a container is repeatedly failing; its last state and kubectl logs with --previous show the last terminated instance, if it emitted logs. A restart count tells you another attempt happened, and the retained termination reason tells you whether Kubernetes recorded an OOM kill. Exit code 137 alone is consistent with termination by SIGKILL; the reported reason, such as OOMKilled, is the stronger clue.',
    workedExample: {
      title: 'A retained out-of-memory reason',
      language: 'text',
      code:
        'Restart Count:  4\n' +
        'Last State:     Terminated\n' +
        '  Reason:       OOMKilled\n' +
        '  Exit Code:    137',
      takeaway:
        'The process ran and the runtime reported an out-of-memory termination, so the next comparison is between the configured memory limit and the available memory evidence.',
    },
    checks: [
      {
        id: 'k8s-basics-1-3-r1-last-step-that-ran-q1',
        prompt:
          "A container restarts repeatedly. Its last state is Terminated with reason Error and exit code 1, and its previous log reads: cat: can't open '/config/queue': No such file or directory. What should you check first?",
        options: [
          {
            id: 'a',
            label: 'The memory limit, as the container keeps restarting',
            correct: false,
            explanation:
              'An out-of-memory kill is recorded with the reason OOMKilled, and the reported reason is the stronger clue. This last state records Error with exit code 1, and the log names a missing path.',
          },
          {
            id: 'b',
            label: "The image pull error recorded in the Pod's Events",
            correct: false,
            explanation:
              'The last state shows that a process ran and exited, and it left a log. A failed pull would leave no logs from that start, with its error in the Events.',
          },
          {
            id: 'c',
            label: "The container's mount and the path it expects",
            correct: true,
            explanation:
              'The last state shows that a process ran and exited, and the previous log identifies the path it tried to read, so the mount and the expected file name come before a change to the restart policy.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DIAGNOSING.anchor,
    parentSectionTitle: SECTION_DIAGNOSING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      POD_LIFECYCLE,
      DEBUG_RUNNING_POD,
      KUBECTL_GET,
      KUBECTL_DESCRIBE,
      KUBECTL_LOGS,
      IMAGES,
      RESOURCES,
      ASSIGN_MEMORY,
      CORE_TYPES,
      CRI_API,
      BASH_MAN,
      SIGNAL_MAN,
      IMAGE_MANAGER,
      IMAGE_TYPES,
      KUBELET_PODS,
      KUBERUNTIME_CONTAINER,
    ],
  },
];

export const KUBERNETES_BASICS_MODULE_1_3_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.3',
  title: 'Pods',
  subtitle: 'See what containers in one Pod share, read Running against Ready, and start a diagnosis from the last step that ran.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.3: Pods - The Atomic Unit',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
