/**
 * Daily Dojo pack for CKA Module 2.1 (Pods Deep-Dive), written to docs/daily-dojo/pack-spec.md
 * (#2278, #4143). The accepted lesson's inline Daily Dojo line states 8 units, so this pack keeps 8 (rule G6).
 * Unit ids are new: no unit id of the withdrawn pack is reused. Every idea, example, correct option and
 * explanation rests on SUPPORTED claims of the accepted CKA 2.1 claim set; the unit-to-claim map travels
 * with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/k8s/cka/part2-workloads-scheduling/module-2.1-pods/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_FUNDAMENTALS = {
  anchor: 'pod-fundamentals-what-kubernetes-actually-schedules',
  title: 'Pod Fundamentals: What Kubernetes Actually Schedules',
};
const SECTION_CREATING = {
  anchor: 'creating-pods-quickly-without-losing-control',
  title: 'Creating Pods Quickly Without Losing Control',
};
const SECTION_LIFECYCLE = {
  anchor: 'lifecycle-status-and-termination',
  title: 'Lifecycle, Status, and Termination',
};
const SECTION_DEBUGGING = {
  anchor: 'debugging-pods-from-symptom-to-evidence',
  title: 'Debugging Pods from Symptom to Evidence',
};
const SECTION_MULTI = {
  anchor: 'multi-container-pods-init-containers-and-shared-volumes',
  title: 'Multi-Container Pods, Init Containers, and Shared Volumes',
};
const SECTION_PROBES = {
  anchor: 'probes-readiness-and-runtime-health',
  title: 'Probes, Readiness, and Runtime Health',
};

const PODS = { title: 'Kubernetes documentation: Pods', url: 'https://kubernetes.io/docs/concepts/workloads/pods/' };
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const POD_TERMINATION = {
  title: 'Kubernetes documentation: Pod termination',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/',
};
const RESOURCES = {
  title: 'Kubernetes documentation: Resource Management for Pods and Containers',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const DEBUG_RUNNING_POD = {
  title: 'Kubernetes documentation: Debug Running Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
};
const SIDECARS = {
  title: 'Kubernetes documentation: Sidecar Containers',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/',
};
const INIT_CONTAINERS = {
  title: 'Kubernetes documentation: Init Containers',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/init-containers/',
};
const POD_API = {
  title: 'Kubernetes API reference: Pod',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/',
};
const KUBE_APISERVER = {
  title: 'Kubernetes documentation: kube-apiserver',
  url: 'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/',
};
const PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-2-1-r2-shared-network',
    number: 1,
    title: 'Containers in a Pod Share One Network',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A Pod is a group of one or more containers, and all of them share the Pod’s network namespace and its IP addresses. That has two everyday effects. First, two containers in the same Pod talk to each other through localhost. Second, they share ports: if the main application listens on TCP port 8080, a second container in that Pod cannot also listen on port 8080, because the port is already taken; a helper uses a different port or connects to the existing one. Containers in separate Pods on the ordinary Pod network have their own addresses, so each of them can listen on 8080.',
    workedExample: {
      title: 'One Pod, two containers',
      language: 'text',
      code:
        'Pod web (one IP address)\n' +
        '  container app     listens on TCP 8080\n' +
        '  container helper  connects to localhost:8080\n' +
        '  container helper  tries to listen on 8080 -> cannot, the port is taken',
      takeaway:
        'The helper reaches the app through localhost because both share the Pod’s network, and for the same reason it cannot open a second listener on the app’s port.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-shared-network-q1',
        prompt:
          'A log helper runs in the same Pod as an app that listens on TCP port 8080. Which statement about the helper is true?',
        options: [
          {
            id: 'a',
            label: 'It has its own IP address, so it can also listen on 8080.',
            correct: false,
            explanation:
              'Containers in a Pod use the Pod’s addresses; separate Pods are what get their own. Because the helper shares the app’s network, port 8080 is already taken.',
          },
          {
            id: 'b',
            label: 'It must use the Pod’s IP address, since localhost stays inside each container.',
            correct: false,
            explanation:
              'Containers in one Pod share a network namespace, so localhost is shared too. Two containers in the same Pod talk to each other through localhost.',
          },
          {
            id: 'c',
            label: 'It can reach the app on localhost:8080 but cannot also listen on 8080.',
            correct: true,
            explanation:
              'Both containers share the Pod’s network namespace and IP addresses. That is why localhost reaches the app, and why a second listener on the same port fails.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_FUNDAMENTALS.anchor,
    parentSectionTitle: SECTION_FUNDAMENTALS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PODS],
  },
  {
    id: 'cka-2-1-r2-requests-and-limits',
    number: 2,
    title: 'Requests Place the Pod, Limits Bound It',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A container’s resource settings do two different jobs. A request is a scheduling promise: Kubernetes tries to place the Pod only on a node that can satisfy the requested CPU and memory. A limit is a runtime boundary: if the container goes over it, it may be throttled for CPU or killed for memory. Limits do not replace requests, because the scheduling decision is made before the container uses any memory or CPU. So when you read a resources block, ask which number the scheduler needs now and which one only applies once the container is running.',
    workedExample: {
      title: 'Read the resources block',
      language: 'yaml',
      code:
        'resources:\n' +
        '  requests:\n' +
        '    memory: "64Mi"\n' +
        '    cpu: "100m"\n' +
        '  limits:\n' +
        '    memory: "128Mi"\n' +
        '    cpu: "200m"',
      takeaway:
        'The 64Mi and 100m requests decide which node can take the Pod; the 128Mi and 200m limits only matter once the container is running.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-requests-and-limits-q1',
        prompt:
          'A container asks for a memory request of 64Mi and a memory limit of 128Mi. Which value does the scheduler use when it picks a node for the Pod?',
        options: [
          {
            id: 'a',
            label: 'The 64Mi request, since placement is decided before memory is used.',
            correct: true,
            explanation:
              'A request is the scheduling promise: Kubernetes tries to place the Pod only on a node that can satisfy it. The decision is made before the container uses any memory.',
          },
          {
            id: 'b',
            label: 'The 128Mi limit, since the Pod may need that much memory later.',
            correct: false,
            explanation:
              'Limits do not replace requests. A limit is a runtime boundary that applies once the container runs; it may be killed if it goes over 128Mi.',
          },
          {
            id: 'c',
            label: 'Neither; it picks the node with the most free memory right now.',
            correct: false,
            explanation:
              'The scheduler places Pods by requests, not by current usage. A node that looks quiet can still be full for scheduling when its requested capacity is already committed.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CREATING.anchor,
    parentSectionTitle: SECTION_CREATING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RESOURCES, POD_API],
  },
  {
    id: 'cka-2-1-r2-phase-during-crash-loop',
    number: 3,
    title: 'Phase Is Not the STATUS Column',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A Pod’s phase, such as Pending or Running, describes its broad lifecycle state. Each container also has its own state: Waiting, Running or Terminated. The STATUS column of kubectl get pods compresses these layers, and it may show a waiting reason like CrashLoopBackOff instead of the phase. Pending means one or more containers are not set up and running yet; Running means the Pod is bound to a node and at least one container is running, starting or restarting. A crashing container does not send the Pod back to Pending: with a restart policy that restarts it, the phase stays Running while STATUS shows CrashLoopBackOff.',
    workedExample: {
      title: 'Two views of the same Pod',
      language: 'text',
      code:
        'kubectl get pods       STATUS: CrashLoopBackOff\n' +
        'Pod phase:             Running\n' +
        'Container state:       Waiting (reason: CrashLoopBackOff)',
      takeaway:
        'STATUS shows the container’s waiting reason, while the phase stays Running because the container keeps being restarted inside the same Pod.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-phase-during-crash-loop-q1',
        prompt:
          'A Pod with restartPolicy: Always has a container that keeps crashing, and STATUS shows CrashLoopBackOff. Which phase does the Pod report?',
        options: [
          {
            id: 'a',
            label: 'Pending, because the crashed container has to start over.',
            correct: false,
            explanation:
              'A crashing container does not send the Pod back to Pending. Pending covers a Pod whose containers are not set up yet, such as one waiting to be scheduled.',
          },
          {
            id: 'b',
            label: 'Running, because the kubelet keeps restarting the container.',
            correct: true,
            explanation:
              'Running covers a Pod whose container is running, starting or restarting. With a restart policy that restarts it, the phase stays Running during the crash loop.',
          },
          {
            id: 'c',
            label: 'Failed, because the container keeps exiting with an error.',
            correct: false,
            explanation:
              'Failed means every container has terminated and will not be restarted. Here the container is restarted each time, so the Pod has not failed.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LIFECYCLE.anchor,
    parentSectionTitle: SECTION_LIFECYCLE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_LIFECYCLE],
  },
  {
    id: 'cka-2-1-r2-restart-policy',
    number: 4,
    title: 'Restart Policy Meets the Exit Code',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The restart policy tells the kubelet what to do after a container terminates, and it should match the kind of work. Always, the default, restarts on any termination, which suits long-running services. OnFailure restarts only on a non-zero exit, which suits work that should retry when it fails. Never does not restart. Exit code 0 means success, so the same exit leads to different results under different policies. Restarts also stay inside the Pod: the kubelet makes replacement containers in the same Pod on the same node, and a Pod is never moved to a different node.',
    workedExample: {
      title: 'One exit code, two policies',
      language: 'text',
      code:
        'Container exits with code 0\n' +
        'restartPolicy: Always     -> restarted, RESTARTS keeps climbing\n' +
        'restartPolicy: OnFailure  -> stays terminated, Pod reaches Succeeded',
      takeaway:
        'Always treats any exit as an interruption, while OnFailure reads exit code 0 as finished work and leaves the container stopped.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-restart-policy-q1',
        prompt: 'A Pod with restartPolicy: OnFailure runs a container that exits with code 0. What happens next?',
        options: [
          {
            id: 'a',
            label: 'The kubelet restarts the container, and RESTARTS starts climbing.',
            correct: false,
            explanation:
              'That is what Always does. OnFailure restarts only on a non-zero exit, and exit code 0 signals successful completion.',
          },
          {
            id: 'b',
            label: 'The Pod is moved to another node to run the work again.',
            correct: false,
            explanation:
              'Restarts happen inside the same Pod on the same node, and a Pod is never moved to a different node. With exit code 0 under OnFailure there is no restart at all.',
          },
          {
            id: 'c',
            label: 'The container stays terminated, and the Pod reaches Succeeded.',
            correct: true,
            explanation:
              'Under OnFailure, exit code 0 means the work completed, so the kubelet does not restart the container, RESTARTS stays at zero and the Pod reaches Succeeded.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LIFECYCLE.anchor,
    parentSectionTitle: SECTION_LIFECYCLE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_LIFECYCLE],
  },
  {
    id: 'cka-2-1-r2-graceful-termination',
    number: 5,
    title: 'What Happens When You Delete a Pod',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Deleting a Pod starts a shutdown, not an instant stop. The API server records a deletion time and a grace period, and kubectl get pods shows the Pod as Terminating. The kubelet runs each container’s preStop hook if it has one, then sends the container its stop signal: the image’s STOPSIGNAL, or SIGTERM when the image sets none. At the same time, Services stop sending the Pod new connections. If the containers are still running when the grace period runs out, the kubelet sends SIGKILL. The default grace period is 30 seconds, so an application should handle its stop signal on purpose.',
    workedExample: {
      title: 'A delete with the default grace period',
      language: 'text',
      code:
        't = 0s    kubectl delete pod web; the Pod shows Terminating\n' +
        't = 0s    kubelet sends SIGTERM; new connections stop arriving\n' +
        't = 30s   the app is still running; kubelet sends SIGKILL',
      takeaway:
        'The application had 30 seconds to finish its work after SIGTERM; when it did not stop in time, the kubelet ended it with SIGKILL.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-graceful-termination-q1',
        prompt:
          'You delete a Pod with default settings. Its application ignores the stop signal and keeps running. What happens to it?',
        options: [
          {
            id: 'a',
            label: 'The kubelet sends SIGKILL once the 30-second grace period runs out.',
            correct: true,
            explanation:
              'The kubelet sends the stop signal first and waits for the grace period, 30 seconds by default. When the period runs out, it sends SIGKILL.',
          },
          {
            id: 'b',
            label: 'The Pod stays Terminating until the application decides to exit.',
            correct: false,
            explanation:
              'The grace period has an end. When it runs out, the kubelet sends SIGKILL, whether or not the application handled its stop signal.',
          },
          {
            id: 'c',
            label: 'The kubelet sends SIGKILL straight away, without a grace period.',
            correct: false,
            explanation:
              'A normal delete gives the application a grace period after its stop signal. Skipping the wait is what a forced deletion does, and only on purpose.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LIFECYCLE.anchor,
    parentSectionTitle: SECTION_LIFECYCLE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_TERMINATION],
  },
  {
    id: 'cka-2-1-r2-pick-the-command',
    number: 6,
    title: 'Pick a Command That Can Answer',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Debugging a Pod is a narrowing process: start from the visible symptom and pick the command that can actually answer your question. A useful test is "could this command possibly answer it?" If the Pod is not scheduled yet, kubectl exec cannot help, because there is no container to enter. If the image cannot be pulled, application logs cannot help, because the process never started. In both cases kubectl describe pod is the next step, because its Events section shows what Kubernetes tried recently, such as a scheduling failure for insufficient CPU or an untolerated taint.',
    workedExample: {
      title: 'Match the symptom to the command',
      language: 'text',
      code:
        'Pending                       -> kubectl describe pod (Events)\n' +
        'ErrImagePull / ImagePullBackOff -> kubectl describe pod (pull events)\n' +
        'CrashLoopBackOff              -> kubectl logs --previous\n' +
        'Running but not working       -> kubectl exec',
      takeaway:
        'Each symptom points at the layer where the evidence is: before a container exists the evidence is in Events, and only a running container can be entered.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-pick-the-command-q1',
        prompt: 'A new Pod shows Pending, and no node has been assigned to it yet. What should you run first?',
        options: [
          {
            id: 'a',
            label: 'kubectl exec into the container to look around inside.',
            correct: false,
            explanation:
              'An unscheduled Pod has no container yet, so there is nothing to enter. The reason it is not scheduled is in the Pod’s Events.',
          },
          {
            id: 'b',
            label: 'kubectl logs on the Pod to read what the app reported.',
            correct: false,
            explanation:
              'The application has not started, so it has not written anything. Reading logs first skips the Events, where scheduling failures are reported.',
          },
          {
            id: 'c',
            label: 'kubectl describe pod and read the Events section.',
            correct: true,
            explanation:
              'Events show what Kubernetes tried recently, so they explain why the Pod is still Pending, for example insufficient CPU or an untolerated taint.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DEBUGGING.anchor,
    parentSectionTitle: SECTION_DEBUGGING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEBUG_RUNNING_POD, KUBE_APISERVER],
  },
  {
    id: 'cka-2-1-r2-init-and-sidecar',
    number: 7,
    title: 'Setup Steps and Helpers That Stay',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'A Pod can run two kinds of helper. A regular init container runs before the app containers, one at a time, and each one must complete successfully before the next init container or any app container starts. That suits a one-time setup step, such as preparing a file. A native sidecar is an init container with restartPolicy: Always. It counts as started once its process is running, then the next containers start, and it keeps running beside the app for the Pod’s whole life. Two regular app containers start with no ordering guarantee, so a second app container is the wrong place for work the app needs first.',
    workedExample: {
      title: 'Both patterns in one Pod',
      language: 'yaml',
      code:
        'initContainers:\n' +
        '- name: init-config        # runs to completion first\n' +
        '  image: busybox:1.38.0\n' +
        '  command: [\'sh\', \'-c\', \'echo "config initialized" > /config/ready\']\n' +
        '- name: log-shipper        # native sidecar: stays running\n' +
        '  image: busybox:1.38.0\n' +
        '  restartPolicy: Always\n' +
        '  command: ["sh", "-c", "tail -F /var/log/nginx/access.log"]\n' +
        'containers:\n' +
        '- name: web                # starts after both\n' +
        '  image: nginx:1.30',
      takeaway:
        'init-config must finish before anything after it starts, while log-shipper only has to be running; web then starts with its file ready and its helper already in place.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-init-and-sidecar-q1',
        prompt:
          'An app needs a config file generated before it starts, plus a log shipper that runs for its whole life. How should the Pod run these two helpers?',
        options: [
          {
            id: 'a',
            label: 'A regular init container for the file and a native sidecar for the shipper.',
            correct: true,
            explanation:
              'The regular init container completes before the app starts, so the file is ready. The native sidecar starts before the app and keeps running beside it.',
          },
          {
            id: 'b',
            label: 'Two regular init containers, one for the file and one for the shipper.',
            correct: false,
            explanation:
              'A regular init container must complete before the next container starts. A log shipper that keeps running would never complete, so the app would never start.',
          },
          {
            id: 'c',
            label: 'Two extra app containers, so the file and the shipper start alongside the app.',
            correct: false,
            explanation:
              'App containers start with no ordering guarantee, so the app may start before its file exists. Work the app needs first belongs in an init container.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MULTI.anchor,
    parentSectionTitle: SECTION_MULTI.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INIT_CONTAINERS, SIDECARS, POD_LIFECYCLE],
  },
  {
    id: 'cka-2-1-r2-probe-consequences',
    number: 8,
    title: 'Choose a Probe by What Failure Does',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Each probe has a different consequence when it fails. When liveness fails, the kubelet stops the container and its restart policy decides whether it starts again, so liveness suits conditions a restart can fix, such as a stuck process. When readiness fails, the Pod’s Ready condition becomes False and it stops receiving new Service traffic, but nothing is restarted, so readiness suits "this Pod cannot take traffic right now". A startup probe holds back liveness and readiness until it succeeds, which gives a slow-starting application its own startup budget. A check on an outside dependency, such as a database, belongs in readiness, not in liveness.',
    workedExample: {
      title: 'The same slow database, two probe choices',
      language: 'text',
      code:
        'Health endpoint waits on a database query; the database slows down\n' +
        'Used for liveness  -> repeated restarts, more cold starts, more load\n' +
        'Used for readiness -> the Pod stops getting new traffic until it recovers',
      takeaway:
        'A restart cannot fix a slow database, so using that endpoint for liveness makes things worse, while readiness only pauses traffic until the dependency recovers.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-probe-consequences-q1',
        prompt:
          'An application’s health endpoint waits on a database query, and the database sometimes slows down. Which probe should use that endpoint?',
        options: [
          {
            id: 'a',
            label: 'Liveness, so the kubelet restarts the app until the database recovers.',
            correct: false,
            explanation:
              'This puts a dependency check in liveness. A restart cannot fix the database, and repeated cold starts can add to its load.',
          },
          {
            id: 'b',
            label: 'Liveness with a longer timeout, so slow answers still count as passing.',
            correct: false,
            explanation:
              'A longer timeout still leaves liveness tied to the database: a long enough slowdown restarts the app anyway. Liveness should check the process itself.',
          },
          {
            id: 'c',
            label: 'Readiness, so the Pod stops receiving new traffic until the database recovers.',
            correct: true,
            explanation:
              'A failed readiness probe stops new traffic without restarting anything, which is the right response to a dependency that is temporarily slow.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PROBES.anchor,
    parentSectionTitle: SECTION_PROBES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PROBES],
  },
];

export const CKA_MODULE_2_1_PACK: DailyPack = {
  id: 'cka-module-2.1',
  title: 'Pods Deep-Dive',
  subtitle: 'Read a Pod’s state, pick the right helper and probe, and predict what Kubernetes does next.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 2.1: Pods Deep-Dive',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
