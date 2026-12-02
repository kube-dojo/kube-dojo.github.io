/**
 * Daily Dojo pack: eight units derived from CKA Module 2.1 (Pods Deep-Dive), renewed for
 * Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_2_1_PARENT_PATH = '/k8s/cka/part2-workloads-scheduling/module-2.1-pods/';
export const CKA_MODULE_2_1_PARENT_TITLE = 'Module 2.1: Pods Deep-Dive';
export const CKA_MODULE_2_1_LAB_ID = 'cka-2.1-pods';
export const CKA_MODULE_2_1_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-2.1-pods';

const SECTION_FUNDAMENTALS = 'Pod Fundamentals: What Kubernetes Actually Schedules';
const SECTION_CREATING = 'Creating Pods Quickly Without Losing Control';
const SECTION_LIFECYCLE = 'Lifecycle, Status, and Termination';
const SECTION_DEBUGGING = 'Debugging Pods from Symptom to Evidence';
const SECTION_MULTI = 'Multi-Container Pods, Init Containers, and Shared Volumes';
const SECTION_PROBES = 'Probes, Readiness, and Runtime Health';

const PODS = {
  title: 'Kubernetes Docs: Pods',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/',
};
const POD_LIFECYCLE = {
  title: 'Kubernetes Docs: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const POD_TERMINATION = {
  title: 'Kubernetes Docs: Termination of Pods',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/',
};
const SIDECARS = {
  title: 'Kubernetes Docs: Sidecar Containers',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/',
};
const INIT_CONTAINERS = {
  title: 'Kubernetes Docs: Init Containers',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/init-containers/',
};
const PROBES = {
  title: 'Kubernetes Docs: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
};
const CONFIGURE_PROBES = {
  title: 'Kubernetes Docs: Configure Liveness, Readiness and Startup Probes',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/',
};
const DEBUG_RUNNING_POD = {
  title: 'Kubernetes Docs: Debug Running Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
};
const KUBECTL_RUN = {
  title: 'Kubernetes Docs: kubectl run',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_run/',
};
const RESIZE = {
  title: 'Kubernetes Docs: Resize CPU and Memory Resources assigned to Containers',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/',
};

export const CKA_MODULE_2_1_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-2-1-shared-pod-boundary',
    number: 1,
    title: 'One Pod, One Network Namespace',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The scheduler places pods, not containers. Every container in a pod shares one network namespace and one pod IP, so containers in the same pod talk over localhost and cannot both bind the same port: the second one fails with address already in use. Two separate pods each get their own IP, so both can listen on 8080. Placement uses the combined requests of the containers that run together, so an oversized helper can keep the whole pod Pending. Readiness is pod-wide too: the pod is Ready only when every app container and every native sidecar is ready, so a quiet helper with a failing probe keeps the pod out of Service endpoints. The pod is ephemeral: a replacement gets a new IP and a fresh emptyDir, so clients use Services, not pod IPs.',
    workedExample: {
      title: 'Same pod, same IP',
      language: 'bash',
      code: [
        "kubectl get pod web -o jsonpath='{.status.podIP}{\"\\n\"}'",
        'kubectl exec web -c sidecar -- wget -qO- http://localhost:80/',
      ].join('\n'),
      takeaway:
        'The sidecar reaches the web container on localhost because they share one network namespace; a different pod would need the pod IP or, better, a Service.',
    },
    checks: [
      {
        id: 'cka-2-1-shared-pod-boundary-q1',
        prompt: 'Two containers in one pod both listen on port 8080. What happens?',
        options: [
          {
            id: 'a',
            label: 'Both start, because each container has its own IP address.',
            correct: false,
            explanation: 'Containers in a pod share one pod IP and one network namespace, so the port space is shared too.',
          },
          {
            id: 'b',
            label: 'The second container fails to bind the port with address already in use.',
            correct: true,
            explanation:
              'Correct. Give co-located containers distinct ports, or split them into separate pods that each get their own IP.',
          },
        ],
      },
    ],
    parentAnchor: 'pod-fundamentals-what-kubernetes-actually-schedules',
    parentSectionTitle: SECTION_FUNDAMENTALS,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [PODS],
  },
  {
    id: 'cka-2-1-generate-then-replace',
    number: 2,
    title: 'Generate YAML, Then Respect Immutability',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubectl run --dry-run=client -o yaml prints a valid Pod manifest without creating anything; kubectl run creates a bare Pod with restartPolicy: Always unless you pass --restart. Edit the generated file, pin the image tag, add requests, then apply it. After creation most of a pod\'s spec is immutable. A normal update may change only container and init-container images, activeDeadlineSeconds, additions to tolerations, and one narrow terminationGracePeriodSeconds case; labels and annotations are metadata and change freely. Anything else, such as a new environment variable, is refused with spec: Forbidden: pod updates may not change fields other than .... CPU and memory have their own path: the resize subresource, stable since Kubernetes 1.35, changes a running pod\'s container requests and limits in place. For any other change, replace the pod. kubectl edit keeps a refused edit in a temporary file, and kubectl replace --force -f deletes the pod and creates it again from that file.',
    workedExample: {
      title: 'Add an env var on the exam',
      language: 'bash',
      code: [
        'kubectl edit pod web            # refused; prints the temporary file path',
        'kubectl replace --force -f /tmp/kubectl-edit-<suffix>.yaml',
      ].join('\n'),
      takeaway:
        'An immutable field means delete and recreate. For a pod a Deployment owns, change the template instead.',
    },
    checks: [
      {
        id: 'cka-2-1-generate-then-replace-q1',
        prompt: 'Which change can a normal update make to a running bare pod?',
        options: [
          {
            id: 'a',
            label: 'Changing a container image with kubectl set image.',
            correct: true,
            explanation: 'Correct. Container images are on the short list of pod spec fields an update may change.',
          },
          {
            id: 'b',
            label: 'Adding an environment variable with kubectl patch.',
            correct: false,
            explanation:
              'The API server refuses it with spec: Forbidden. Replace the pod, or change the controller template.',
          },
        ],
      },
    ],
    parentAnchor: 'creating-pods-quickly-without-losing-control',
    parentSectionTitle: SECTION_CREATING,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [KUBECTL_RUN, RESIZE],
  },
  {
    id: 'cka-2-1-phase-state-conditions',
    number: 3,
    title: 'Phase, Container State and Conditions',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A pod phase is broad: Pending covers waiting to be scheduled, pulling images and running init containers; Running means bound to a node with all containers created and at least one running or restarting; Succeeded and Failed mean every container terminated and none will restart; Unknown means the node stopped reporting. Each container has its own state, Waiting, Running or Terminated, with a reason and exit code. A crashing container does not send the pod back to Pending: with a restart policy that restarts it, the phase stays Running while STATUS shows CrashLoopBackOff. Conditions give a finer view. PodScheduled, PodReadyToStartContainers (stable in Kubernetes 1.37), Initialized, ContainersReady and Ready each carry a reason and message when False, for example ContainersNotReady with containers with unready status: [web].',
    workedExample: {
      title: 'Read the conditions',
      language: 'bash',
      code: "kubectl get pod web -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{\"\\n\"}{end}'",
      takeaway: 'Running with Ready=False is a readiness problem, not a crash: the first False condition names the blocker.',
    },
    checks: [
      {
        id: 'cka-2-1-phase-state-conditions-q1',
        prompt: 'A container in a Deployment pod keeps crashing and restarting. What is the pod phase?',
        options: [
          {
            id: 'a',
            label: 'Pending, because the container is not running.',
            correct: false,
            explanation: 'Pending is before the containers are set up. A restarting container keeps the pod in Running.',
          },
          {
            id: 'b',
            label: 'Running, with CrashLoopBackOff in the STATUS column.',
            correct: true,
            explanation:
              'Correct. STATUS shows the container\'s waiting reason; the phase stays Running while the kubelet keeps restarting it.',
          },
        ],
      },
    ],
    parentAnchor: 'lifecycle-status-and-termination',
    parentSectionTitle: SECTION_LIFECYCLE,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [POD_LIFECYCLE],
  },
  {
    id: 'cka-2-1-graceful-termination',
    number: 4,
    title: 'What Happens When You Delete a Pod',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Deleting a pod records a deletion timestamp and a grace period, and kubectl get pods shows Terminating. The kubelet runs each container\'s preStop hook, then sends the stop signal: the image\'s STOPSIGNAL, or SIGTERM when the image sets none. Meanwhile the pod\'s EndpointSlice entries are marked terminating and not ready, so Services stop sending it new connections. When the grace period ends, the kubelet sends SIGKILL. The preStop hook spends the same grace period, with one extra 2 seconds if it is still running at the deadline. The default is 30 seconds. Native sidecars stop last: the kubelet waits until every app container has stopped, then stops the sidecars in reverse spec order. A forced delete (--grace-period=0 --force) removes the API object without waiting for the kubelet, so the containers may still be running on the node.',
    workedExample: {
      title: 'Watch the grace period',
      language: 'bash',
      code: [
        'kubectl delete pod web --wait=false',
        "kubectl get pod web -o jsonpath='{.metadata.deletionGracePeriodSeconds}{\"\\n\"}'",
        'kubectl wait --for=delete pod/web --timeout=90s',
      ].join('\n'),
      takeaway: 'The pod lingers as Terminating while preStop and the stop signal run; that time comes out of the grace period.',
    },
    checks: [
      {
        id: 'cka-2-1-graceful-termination-q1',
        prompt: 'A pod has a 10-second preStop sleep and the default grace period. How long can the app take to exit after its stop signal?',
        options: [
          {
            id: 'a',
            label: 'About 20 seconds, because preStop used 10 of the 30.',
            correct: true,
            explanation: 'Correct. The preStop hook runs inside the same grace period, and SIGKILL follows when it runs out.',
          },
          {
            id: 'b',
            label: 'A full 30 seconds, because the grace period starts after preStop.',
            correct: false,
            explanation:
              'The grace period starts at deletion. Raise terminationGracePeriodSeconds if preStop and shutdown need more time.',
          },
        ],
      },
    ],
    parentAnchor: 'lifecycle-status-and-termination',
    parentSectionTitle: SECTION_LIFECYCLE,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [POD_TERMINATION, SIDECARS],
  },
  {
    id: 'cka-2-1-restart-policy',
    number: 5,
    title: 'Restart Policy and Exit Codes',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'restartPolicy decides what the kubelet does after a container exits. Always, the default and the only value a Deployment template allows, restarts on any exit, even exit 0. OnFailure restarts only on a non-zero exit, so a clean finish leaves the pod Completed with zero restarts. Never restarts nothing. Restarts use a growing back-off, which is what CrashLoopBackOff names. Since Kubernetes 1.35 container restart rules are beta and on by default: an app container or a regular init container can set its own restartPolicy and restartPolicyRules that match exit codes, and a container without its own policy follows the pod\'s. Native sidecars always use Always. RESTARTS is a counter, not a cause: pair it with Last State, the exit code and logs --previous.',
    workedExample: {
      title: 'Restart history',
      language: 'bash',
      code: [
        'kubectl get pod worker',
        'kubectl describe pod worker | grep -A5 "Last State"',
        'kubectl logs worker --previous',
      ].join('\n'),
      takeaway:
        'RESTARTS shows how many and how long ago; Last State and --previous show why.',
    },
    checks: [
      {
        id: 'cka-2-1-restart-policy-q1',
        prompt: 'A batch pod with restartPolicy: OnFailure exits with code 0. What do you see?',
        options: [
          {
            id: 'a',
            label: 'RESTARTS keeps climbing, because the pod should keep running.',
            correct: false,
            explanation: 'Only the Always policy restarts after exit 0.',
          },
          {
            id: 'b',
            label: 'STATUS Completed with zero restarts.',
            correct: true,
            explanation: 'Correct. Exit 0 is success, and OnFailure restarts only on a non-zero exit.',
          },
        ],
      },
    ],
    parentAnchor: 'lifecycle-status-and-termination',
    parentSectionTitle: SECTION_LIFECYCLE,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [POD_LIFECYCLE],
  },
  {
    id: 'cka-2-1-debug-order',
    number: 6,
    title: 'Debug From Symptom to Evidence',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Pick the command that can answer your current question. A Pending pod has no container, so read kubectl describe pod or kubectl events --for pod/<name>: insufficient requests, taints, affinity or volumes. ErrImagePull means a pull just failed, and ImagePullBackOff that the kubelet is waiting before the next attempt; read the pull events. CrashLoopBackOff means the process starts and exits; kubectl logs --previous shows the instance that crashed, and Last State shows its exit code. Running but not ready points at the readiness probe and its Unhealthy events. Only a running container can be entered with kubectl exec, and only if the image has the command. For a running container whose image lacks tools, kubectl debug adds an ephemeral debug container; its --profile defaults to general. In multi-container pods always pass -c, or logs and exec use the default container.',
    workedExample: {
      title: 'Crash loop evidence',
      language: 'bash',
      code: [
        'kubectl get pod api',
        'kubectl logs api -c app --previous',
        'kubectl events --for pod/api --types=Warning',
      ].join('\n'),
      takeaway: 'Collect evidence before you delete or patch anything; a replacement pod resets it.',
    },
    checks: [
      {
        id: 'cka-2-1-debug-order-q1',
        prompt: 'A pod has been Pending for five minutes and kubectl logs returns an error. What next?',
        options: [
          {
            id: 'a',
            label: 'kubectl exec into the container to look around.',
            correct: false,
            explanation: 'A Pending pod may have no container yet, so there is nothing to enter.',
          },
          {
            id: 'b',
            label: 'Read the Events with kubectl describe pod or kubectl events --for.',
            correct: true,
            explanation: 'Correct. Events explain scheduling, volume and image failures that happen before any process runs.',
          },
        ],
      },
    ],
    parentAnchor: 'debugging-pods-from-symptom-to-evidence',
    parentSectionTitle: SECTION_DEBUGGING,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [DEBUG_RUNNING_POD],
  },
  {
    id: 'cka-2-1-native-sidecars',
    number: 7,
    title: 'Init Containers and Native Sidecars',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Init containers run one at a time, in spec order, and each must finish with exit 0 before the next starts and before any app container starts. A failure blocks the pod with an Init: status while the kubelet retries, or fails the pod when restartPolicy is Never. Regular init containers cannot have probes. A native sidecar is an init container with restartPolicy: Always. It counts as started once its process runs, or once its startupProbe succeeds, and only then does the kubelet start the next init container and, finally, the app containers. Its readiness probe counts toward the pod\'s Ready condition. At shutdown it stops after the app containers, in reverse spec order, and it never keeps a Job\'s pod from completing. A helper listed as a second regular container gets none of these guarantees.',
    workedExample: {
      title: 'Setup, then a sidecar, then the app',
      language: 'yaml',
      code: [
        'initContainers:',
        '- name: render-config      # runs to completion first',
        '  image: busybox:1.38.0',
        '- name: log-shipper        # native sidecar: starts next, stops last',
        '  image: busybox:1.38.0',
        '  restartPolicy: Always',
        'containers:',
        '- name: web',
        '  image: nginx:1.30',
      ].join('\n'),
      takeaway: 'Commands omitted. Order in initContainers is start order; restartPolicy: Always turns an entry into a sidecar.',
    },
    checks: [
      {
        id: 'cka-2-1-native-sidecars-q1',
        prompt: 'Your log shipper must be reading before the app writes its first line. Where do you declare it?',
        options: [
          {
            id: 'a',
            label: 'As a second entry under containers.',
            correct: false,
            explanation: 'App containers start with no ordering guarantee, so the shipper can miss the first lines.',
          },
          {
            id: 'b',
            label: 'Under initContainers with restartPolicy: Always.',
            correct: true,
            explanation: 'Correct. A native sidecar starts before the app containers and stops after them.',
          },
        ],
      },
    ],
    parentAnchor: 'multi-container-pods-init-containers-and-shared-volumes',
    parentSectionTitle: SECTION_MULTI,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [SIDECARS, INIT_CONTAINERS],
  },
  {
    id: 'cka-2-1-probe-consequences',
    number: 8,
    title: 'Probes and Their Consequences',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Choose a probe by what its failure does. A failed liveness or startup probe makes the kubelet stop the container, and the restart policy decides whether it starts again. A failed readiness probe restarts nothing: the pod stays Running, READY drops, the Ready condition turns False, and Services stop sending it traffic. A startup probe disables liveness and readiness checks until it succeeds, which gives slow starters their own budget. Probes can use HTTP, TCP, gRPC or exec. Defaults apply when you omit timing fields: periodSeconds 10, timeoutSeconds 1, successThreshold 1 and failureThreshold 3, so the kubelet acts only after three consecutive failed checks. Keep liveness cheap and local; put dependency checks such as a database in readiness, or a dependency slowdown becomes a restart storm.',
    workedExample: {
      title: 'Readiness without restarts',
      language: 'yaml',
      code: [
        'readinessProbe:',
        '  httpGet:',
        '    path: /ready',
        '    port: 8080',
        '  periodSeconds: 5      # timeoutSeconds 1 and failureThreshold 3 by default',
      ].join('\n'),
      takeaway: 'A failing readiness probe removes traffic and leaves the process alone.',
    },
    checks: [
      {
        id: 'cka-2-1-probe-consequences-q1',
        prompt: 'A /health endpoint that queries the database is used as a liveness probe. The database slows down. What happens?',
        options: [
          {
            id: 'a',
            label: 'Pods stop receiving traffic but keep running.',
            correct: false,
            explanation: 'That is what a readiness probe does. Liveness failures stop the container.',
          },
          {
            id: 'b',
            label: 'The kubelet stops and restarts the containers, adding cold starts to the outage.',
            correct: true,
            explanation: 'Correct. Move the dependency check to readiness and keep liveness for process health.',
          },
        ],
      },
    ],
    parentAnchor: 'probes-readiness-and-runtime-health',
    parentSectionTitle: SECTION_PROBES,
    labId: CKA_MODULE_2_1_LAB_ID,
    labUrl: CKA_MODULE_2_1_LAB_URL,
    sources: [PROBES, CONFIGURE_PROBES],
  },
];

export const CKA_MODULE_2_1_PACK: DailyPack = {
  id: 'cka-module-2.1',
  title: 'CKA Pods Deep-Dive',
  subtitle:
    'Eight 3–5 minute units from CKA Module 2.1 — the shared pod boundary, immutable pod specs, phases and conditions, graceful termination, restart policy, debugging order, native sidecars and probes.',
  parentModulePath: CKA_MODULE_2_1_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_2_1_PARENT_TITLE,
  labId: CKA_MODULE_2_1_LAB_ID,
  labUrl: CKA_MODULE_2_1_LAB_URL,
  units: CKA_MODULE_2_1_UNITS,
};
