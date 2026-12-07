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
const EMPTYDIR = {
  title: 'Kubernetes documentation: Volumes (emptyDir)',
  url: 'https://kubernetes.io/docs/concepts/storage/volumes/#emptydir',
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
      'You add a helper container to an application’s Pod, and you need to know how the two will reach each other and which ports each can use. The answer comes from what a Pod is: a group of one or more containers that share the Pod’s network namespace and its IP addresses. So two containers in the same Pod talk to each other through localhost, and localhost:8080 reaches the main container when its process is actually listening on that port; a helper that starts first has to retry until the app listens. They also share ports: if the main application listens on the Pod’s address on TCP port 8080, a second container in that Pod cannot open the same listener; a helper uses a different port or connects to the existing one. Containers in separate Pods on the ordinary Pod network have their own addresses, so each of them can listen on 8080.',
    workedExample: {
      title: 'One Pod, two containers',
      language: 'text',
      code:
        'Pod web (one IP address)\n' +
        '  container app     listens on TCP 8080 on the Pod’s address and localhost\n' +
        '  container helper  connects to localhost:8080 -> reaches app\n' +
        '  container helper  opens its own listener on the Pod’s address, port 8080 -> cannot, the port is taken',
      takeaway:
        'The helper reaches the app through localhost because both share the Pod’s network, and for the same reason it cannot open a second listener on the app’s port.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-shared-network-q1',
        prompt:
          'The main app in a Pod is configured to accept connections on localhost:8080. A helper container in the same Pod connects to localhost:8080, and its connections are refused, although both containers show as running. What do you check first?',
        options: [
          {
            id: 'a',
            label: 'Whether to use the Pod’s IP, since localhost stays inside each container.',
            correct: false,
            explanation:
              'Containers in one Pod share a network namespace, so localhost is shared too. Two containers in the same Pod talk to each other through localhost.',
          },
          {
            id: 'b',
            label: 'Whether the main app accepts connections there yet.',
            correct: true,
            explanation:
              'Containers in a Pod share one network namespace, so localhost:8080 reaches the main container when its process is actually listening there. Check whether the app bound a different port, binds only after its startup work, or crashed.',
          },
          {
            id: 'c',
            label: 'Whether the helper got its own IP, so localhost is not the app.',
            correct: false,
            explanation:
              'Containers in a Pod use the Pod’s addresses; separate Pods are what get their own. The helper and the app share one network, so localhost is the right address.',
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
      'You read a container’s resources block and need to know which number decides where the Pod can run. The two settings do different jobs. A request is a scheduling promise: Kubernetes tries to place the Pod only on a node that can satisfy the requested CPU and memory. A limit is a runtime boundary: if the container goes over it, it may be throttled for CPU or killed for memory. Limits do not replace requests, because the scheduling decision is made before the container uses any memory or CPU, and the scheduler compares requests with the capacity not yet requested on a node, not with its current usage. So ask which number the scheduler needs now and which one only applies once the container is running.',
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
          'A node has 600Mi of memory not yet requested by other Pods, and its live memory use is low. Pod A requests 256Mi and Pod B requests 1Gi of memory; both set a 1Gi limit. Nothing else limits placement. Which Pod can the scheduler place there?',
        options: [
          {
            id: 'a',
            label: 'Neither, since each Pod’s 1Gi limit is more than 600Mi.',
            correct: false,
            explanation:
              'Limits do not replace requests. A limit is a runtime boundary that applies once the container runs; placement is decided by the request.',
          },
          {
            id: 'b',
            label: 'Both, since the node’s live memory use is low.',
            correct: false,
            explanation:
              'The scheduler places Pods by requests, not by current usage. A node that looks quiet can still be full for scheduling when its requested capacity is already committed, and 1Gi does not fit in 600Mi.',
          },
          {
            id: 'c',
            label: 'Pod A, since its 256Mi request fits in the 600Mi.',
            correct: true,
            explanation:
              'A request is the scheduling promise: Kubernetes tries to place the Pod only on a node that can satisfy it. Pod A’s 256Mi request fits in the unrequested 600Mi; Pod B’s 1Gi does not.',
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
      'kubectl get pods shows a STATUS such as CrashLoopBackOff, and you need to know what that says about the Pod’s lifecycle. The STATUS column compresses several layers. A Pod’s phase, such as Pending or Running, describes its broad lifecycle state, while each container has its own state: Waiting, Running or Terminated. STATUS may show a waiting reason like ImagePullBackOff or CrashLoopBackOff instead of the phase. Pending means one or more containers are not set up and running yet: the Pod is waiting to be scheduled, pulling images or running init containers. Running means the Pod is bound to a node, all its containers are created, and at least one is running, starting or restarting. A crashing container does not send the Pod back to Pending: with a restart policy that restarts it, the phase stays Running.',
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
          'A new Pod has been assigned to a node, but its only container image cannot be pulled, and STATUS shows ImagePullBackOff. Which phase does the Pod report?',
        options: [
          {
            id: 'a',
            label: 'Pending, since its container is not running yet.',
            correct: true,
            explanation:
              'Pending covers a Pod whose containers are not set up and running yet, and pulling images is one of those stages. STATUS shows the waiting reason, not the phase.',
          },
          {
            id: 'b',
            label: 'Running, because the Pod is already bound to a node.',
            correct: false,
            explanation:
              'Being bound to a node is not enough. Running also needs every container created and at least one running, starting or restarting, and this container never started.',
          },
          {
            id: 'c',
            label: 'Failed, because the image pull keeps failing.',
            correct: false,
            explanation:
              'Failed means every container has terminated and will not be restarted. This container has not run at all; it is waiting for its image.',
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
      'You run a task in a Pod and need to predict whether its container will start again after it exits. The restart policy tells the kubelet what to do after a container terminates, and it should match the kind of work. Always, the default, restarts on any termination, which suits long-running services. OnFailure restarts only on a non-zero exit, which suits work that should retry when it fails. Never does not restart, which suits one-time scripts. Exit code 0 means success, so the same exit leads to different results under different policies. When a Pod’s containers have all terminated and will not be restarted, the Pod reaches Succeeded if they all succeeded, or Failed if at least one failed. Restarts stay inside the Pod: the kubelet makes replacement containers in the same Pod on the same node, and a Pod is never moved to a different node.',
    workedExample: {
      title: 'One exit code, two policies',
      language: 'text',
      code:
        'Pod with one container; on its first run it exits with code 0\n' +
        'restartPolicy: Always     -> restarted, RESTARTS keeps climbing\n' +
        'restartPolicy: OnFailure  -> stays terminated, RESTARTS stays 0, Pod reaches Succeeded',
      takeaway:
        'Always treats any exit as an interruption, while OnFailure reads exit code 0 as finished work and leaves the container stopped.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-restart-policy-q1',
        prompt:
          'A Pod with restartPolicy: Never has one container. On its first run, the container exits with code 1. What happens next?',
        options: [
          {
            id: 'a',
            label: 'The kubelet restarts it, since the exit code is not zero.',
            correct: false,
            explanation:
              'Restarting on a non-zero exit is what OnFailure does. Never does not restart the container, whatever its exit code.',
          },
          {
            id: 'b',
            label: 'The Pod is moved to another node to run the task again.',
            correct: false,
            explanation:
              'Restarts happen inside the same Pod on the same node, and a Pod is never moved to a different node. Under Never there is no restart at all.',
          },
          {
            id: 'c',
            label: 'It stays terminated, and the Pod reaches Failed.',
            correct: true,
            explanation:
              'Never does not restart, so the only container stays terminated after a failed exit, and a Pod whose containers terminated with a failure and will not restart reaches Failed.',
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
      'You delete a Pod and it sits in Terminating for a while; that wait is the shutdown Kubernetes gives it. The API server records a deletion time and a grace period. The kubelet runs each container’s preStop hook if it has one, then sends the container its stop signal: the image’s STOPSIGNAL, or SIGTERM when the image sets none. At the same time, Services stop sending the Pod new connections. When the grace period runs out, the kubelet sends SIGKILL. A preStop hook counts against the same grace period; if the hook is still running when the period expires, the kubelet grants one extra 2 seconds. The default is 30 seconds, and kubectl delete pod --grace-period=5 sets a shorter one on purpose. A forced deletion is different again: the API server deletes the object without waiting for the kubelet to confirm that the containers stopped, so they can keep running on the node for a while.',
    workedExample: {
      title: 'A delete with the default grace period',
      language: 'text',
      code:
        'Pod web, no preStop hook, image sets no STOPSIGNAL\n' +
        't = 0s    kubectl delete pod web; the Pod shows Terminating\n' +
        't = 0s    kubelet sends SIGTERM; new connections stop arriving\n' +
        't = 30s   the app is still running; kubelet sends SIGKILL',
      takeaway:
        'With no preStop hook, the whole 30-second budget went to the application after SIGTERM; when it did not stop in time, the kubelet ended it with SIGKILL.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-graceful-termination-q1',
        prompt:
          'You run kubectl delete pod api --grace-period=5. The Pod has no preStop hook, and its application ignores the stop signal. What happens to the application?',
        options: [
          {
            id: 'a',
            label: 'The kubelet sends SIGKILL once the 5-second grace period runs out.',
            correct: true,
            explanation:
              'The kubelet sends the stop signal first and waits for the grace period, here 5 seconds. When the period runs out with the app still running, it sends SIGKILL.',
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
            label: 'The kubelet kills it at once, since a short period skips the shutdown.',
            correct: false,
            explanation:
              'A short grace period still starts with the stop signal and a wait. Skipping the wait is a forced deletion, and even that only stops the API server waiting for the kubelet; the containers can keep running for a while.',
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
      'A Pod is not working and you have several kubectl commands to choose from; the first one you run should be one that can answer your question. Start from the visible symptom. A useful test is "could this command possibly answer it?" If the Pod is not scheduled yet, kubectl exec cannot help, because there is no container to enter. If the image cannot be pulled, application logs cannot help, because the process never started. In both cases kubectl describe pod is the next step, because its Events section shows what Kubernetes tried recently, such as a scheduling failure for insufficient CPU or an untolerated taint.',
    workedExample: {
      title: 'A Pending Pod with no node',
      language: 'text',
      code:
        'kubectl get pods        STATUS: Pending, no node assigned\n' +
        'kubectl exec            no container exists yet to enter\n' +
        'kubectl logs            the app never started, nothing written\n' +
        'kubectl describe pod    Events name the scheduling failure, such as insufficient CPU',
      takeaway:
        'Before a container exists, the evidence is in the Pod’s Events, so describe is the one command here that can answer why the Pod is still Pending.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-pick-the-command-q1',
        prompt:
          'A new Pod was assigned to a node, but STATUS shows ImagePullBackOff and the container never started. What should you run first?',
        options: [
          {
            id: 'a',
            label: 'kubectl exec into the container to look around inside.',
            correct: false,
            explanation:
              'The container never started, so there is nothing to enter. The reason the image cannot be pulled is in the Pod’s Events.',
          },
          {
            id: 'b',
            label: 'kubectl logs on the Pod to read what the app reported.',
            correct: false,
            explanation:
              'The application never started, so it has not written anything. Reading logs first skips the Events, where the failed pull is reported.',
          },
          {
            id: 'c',
            label: 'kubectl describe pod and read the Events section.',
            correct: true,
            explanation:
              'Events show what Kubernetes tried recently, and for a failed image pull the pull event carries the error, such as a wrong name or tag or missing registry access.',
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
      'Your web app needs a config file generated before it starts, and a log shipper that reads its access log for its whole life. A Pod has two kinds of helper for this. A regular init container runs before the app containers, one at a time, and each must complete successfully before the next init container or any app container starts. A native sidecar is an init container with restartPolicy: Always: it counts as started once its process is running, then the next containers start, and it keeps running beside the app. Start order does not share files, though. Containers in a Pod can mount the same volumes, so the setup step writes into a volume the app also mounts, and the shipper reads a log file on a volume mounted in both. Two regular app containers start with no ordering guarantee, so a second app container is the wrong place for work the app needs first.',
    workedExample: {
      title: 'Both patterns in one Pod',
      language: 'yaml',
      code:
        'initContainers:\n' +
        '- name: init-config        # runs to completion first\n' +
        '  image: busybox:1.38.0\n' +
        '  command: [\'sh\', \'-c\', \'echo "config initialized" > /config/ready\']\n' +
        '  volumeMounts: [{name: config, mountPath: /config}]\n' +
        '- name: log-shipper        # native sidecar: stays running\n' +
        '  image: busybox:1.38.0\n' +
        '  restartPolicy: Always\n' +
        '  command: ["sh", "-c", "tail -F /var/log/nginx/access.log"]\n' +
        '  volumeMounts: [{name: logs, mountPath: /var/log/nginx}]\n' +
        'containers:\n' +
        '- name: web                # starts after both\n' +
        '  image: nginx:1.30\n' +
        '  volumeMounts: [{name: config, mountPath: /config}, {name: logs, mountPath: /var/log/nginx}]\n' +
        'volumes: [{name: config, emptyDir: {}}, {name: logs, emptyDir: {}}]',
      takeaway:
        'init-config fills the shared config volume before anything after it starts, log-shipper only has to be running, and web starts with the file in place and its log shared.',
    },
    checks: [
      {
        id: 'cka-2-1-r2-init-and-sidecar-q1',
        prompt:
          'An app must not start until its static assets have been downloaded into a shared volume, and it needs a proxy helper running beside it for its whole life. How should the Pod run these two helpers?',
        options: [
          {
            id: 'a',
            label: 'Two regular init containers, one for the assets and one for the proxy.',
            correct: false,
            explanation:
              'A regular init container must complete before the next container starts. A proxy that keeps running would never complete, so the app would never start.',
          },
          {
            id: 'b',
            label: 'A regular init container for the assets and a native sidecar for the proxy.',
            correct: true,
            explanation:
              'The regular init container completes its download before the app starts, so the assets are in the shared volume. The native sidecar starts before the app and keeps running beside it.',
          },
          {
            id: 'c',
            label: 'Two extra app containers, so the assets and the proxy start alongside the app.',
            correct: false,
            explanation:
              'App containers start with no ordering guarantee, so the app may start before its assets exist. Work the app needs first belongs in an init container.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MULTI.anchor,
    parentSectionTitle: SECTION_MULTI.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INIT_CONTAINERS, SIDECARS, PODS, EMPTYDIR],
  },
  {
    id: 'cka-2-1-r2-probe-consequences',
    number: 8,
    title: 'Choose a Probe by What Failure Does',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have one health endpoint and have to decide which probe uses it; the right choice depends on what each probe does when it fails. When liveness fails, the kubelet stops the container and its restart policy decides whether it starts again, so liveness suits conditions a restart can fix, such as a stuck process. When readiness fails, the Pod’s Ready condition becomes False and it stops receiving new Service traffic, but nothing is restarted, so readiness suits "this Pod cannot take traffic right now". A startup probe holds back liveness and readiness until it succeeds, which gives a slow-starting application its own startup budget. A check on an outside dependency belongs in readiness, not in liveness.',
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
          'An app sometimes deadlocks: its process keeps running but stops answering a cheap local /alive check, and only a restart clears it. Which probe should use /alive?',
        options: [
          {
            id: 'a',
            label: 'Readiness, so the Pod stops getting traffic until it answers.',
            correct: false,
            explanation:
              'A failed readiness probe stops new traffic but restarts nothing. A deadlock that only a restart clears would leave the Pod out of traffic without recovering.',
          },
          {
            id: 'b',
            label: 'Liveness, so the kubelet stops the stuck container.',
            correct: true,
            explanation:
              'When liveness fails, the kubelet stops the container and its restart policy decides whether it starts again. That suits a stuck process a restart can repair, such as a deadlock.',
          },
          {
            id: 'c',
            label: 'A startup probe, so it is checked until it answers again.',
            correct: false,
            explanation:
              'A startup probe only holds back liveness and readiness until it first succeeds, to give a slow start its own budget. It does not keep watching a running app.',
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
