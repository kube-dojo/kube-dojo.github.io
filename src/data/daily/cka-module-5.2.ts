/**
 * Daily Dojo pack: nine units derived from CKA Module 5.2 (Application Failures), renewed for
 * Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_5_2_PARENT_PATH = '/k8s/cka/part5-troubleshooting/module-5.2-application-failures/';
export const CKA_MODULE_5_2_PARENT_TITLE = 'Module 5.2: Application Failures';
export const CKA_MODULE_5_2_LAB_ID = 'cka-5.2-application-failures';
export const CKA_MODULE_5_2_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-5.2-application-failures';

const POD_LIFECYCLE = {
  title: 'Kubernetes Docs: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const DEBUG_RUNNING_POD = {
  title: 'Kubernetes Docs: Debug Running Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
};
const IMAGES = {
  title: 'Kubernetes Docs: Images',
  url: 'https://kubernetes.io/docs/concepts/containers/images/',
};
const DEPLOYMENTS = {
  title: 'Kubernetes Docs: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};

export const CKA_MODULE_5_2_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-5-2-startup-checkpoints',
    number: 1,
    title: 'Read the Status as a Startup Checkpoint',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Pod status tells you how far startup got, once you know whether it has a node. An empty .spec.nodeName and a PodScheduled condition of False mean the scheduler has not placed it: check requests, taints, selectors and volume binding. Phase Pending alone is not enough, because a placed Pod waiting for an image or a volume is Pending too; kubectl then shows ContainerCreating or a pull error, and the kubelet owns the problem. A restart count means a process started and stopped.',
    workedExample: {
      title: 'Let the scheduler explain an unscheduled Pod',
      language: 'bash',
      code: [
        "kubectl -n shop get pod web-5d8f7 -o jsonpath='{.spec.nodeName}{\" \"}{.status.conditions[?(@.type==\"PodScheduled\")].status}'",
        '#  False   (no node name yet)',
        'kubectl -n shop describe pod web-5d8f7 | grep -A 10 Events',
        '# Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient memory.',
      ].join('\n'),
      takeaway:
        'Insufficient memory compares the Pod\'s memory request with each node\'s allocatable memory minus what other Pods already request, not with free memory on the host.',
    },
    checks: [
      {
        id: 'cka-5-2-startup-q1',
        prompt:
          'A Pod shows STATUS Pending, its .spec.nodeName is empty, its PodScheduled condition is False, and kubectl logs prints nothing. What should you inspect first?',
        options: [
          {
            id: 'a',
            label: 'The container image tag, because an empty log means the image is wrong.',
            correct: false,
            explanation:
              'This Pod has no node yet, so no image has been pulled and no process has run. The image is not the next question.',
          },
          {
            id: 'b',
            label: 'The scheduler message in the Pod\'s Events.',
            correct: true,
            explanation:
              'Correct. An unscheduled Pod is a scheduling problem until evidence proves otherwise, and the FailedScheduling Event names what blocked placement.',
          },
          {
            id: 'c',
            label: 'The liveness probe, because it may be killing the container.',
            correct: false,
            explanation:
              'Probes run only in a started container. An unscheduled Pod has not reached that point.',
          },
        ],
      },
    ],
    parentAnchor: 'reading-the-pod-startup-path',
    parentSectionTitle: 'Reading the Pod Startup Path',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [POD_LIFECYCLE, DEBUG_RUNNING_POD],
  },
  {
    id: 'cka-5-2-preparation-evidence',
    number: 2,
    title: 'Find What Kubelet Is Still Preparing',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'In ContainerCreating the main process does not exist yet, so empty logs are expected. Two kinds of evidence tell you what the kubelet is waiting for. The PodReadyToStartContainers condition, stable since Kubernetes 1.37, turns True after sandbox, network and volume setup; while False its message says why. The Pod\'s Events name a failed mount or pull. Since kubectl 1.36, describe prints Events by default only when the request resolves to exactly one object; a selector matching several Pods, or a name kubectl has to expand as a prefix, omits them unless you add --show-events=true.',
    workedExample: {
      title: 'Condition first, then Events',
      language: 'bash',
      code: [
        "kubectl -n shop get pod web-5d8f7 -o jsonpath='{.status.conditions[?(@.type==\"PodReadyToStartContainers\")].status}'",
        'kubectl -n shop describe pod web-5d8f7 | grep -A 10 Events',
        '# Warning  FailedMount  MountVolume.SetUp failed for volume "config" : configmap "app-settings" not found',
      ].join('\n'),
      takeaway:
        'The Event names the missing object and the namespace is the Pod\'s own, so the fix is to create app-settings in shop.',
    },
    checks: [
      {
        id: 'cka-5-2-prep-q1',
        prompt:
          'Deployment web has three Pods. You run kubectl describe pods -l app=web on a kubectl 1.37 client and see no Events sections. What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'Nothing about the Pods: the selector matched three objects, so Events are omitted unless you pass --show-events=true.',
            correct: true,
            explanation:
              'Correct. Since kubectl 1.36, Events are shown by default only when the request resolves to exactly one object. Add --show-events=true or describe one Pod by its full name.',
          },
          {
            id: 'b',
            label: 'The Pods are healthy, because a failing Pod always has Events.',
            correct: false,
            explanation:
              'The Events were not requested. Missing output is not evidence that nothing happened.',
          },
          {
            id: 'c',
            label: 'Events have expired, so you must restart the kubelet to regenerate them.',
            correct: false,
            explanation:
              'Restarting the kubelet is a node change that destroys timing evidence, and the Events were simply not printed.',
          },
        ],
      },
    ],
    parentAnchor: 'reading-the-pod-startup-path',
    parentSectionTitle: 'Reading the Pod Startup Path',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [POD_LIFECYCLE, DEBUG_RUNNING_POD],
  },
  {
    id: 'cka-5-2-crashloop-backoff',
    number: 3,
    title: 'CrashLoopBackOff Is a Waiting Room',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'CrashLoopBackOff is not a cause. The container started, exited, and the kubelet is waiting before it tries again. The first restart after an exit is immediate; later ones wait 10 seconds by default, doubling up to a 300-second cap, and the record resets after the container runs for twice the cap, ten minutes by default. A node\'s kubelet configuration can lower the cap with crashLoopBackOff.maxContainerRestartPeriod. The cause is in the last terminated state and the previous instance\'s logs.',
    workedExample: {
      title: 'Read the instance that died',
      language: 'bash',
      code: [
        'kubectl -n shop get pod api-7c9f4 -o jsonpath=\'{.status.containerStatuses[0].lastState.terminated.exitCode}\'',
        'kubectl -n shop logs api-7c9f4 -c app --previous',
        '# Error: REDIS_HOST not set',
      ].join('\n'),
      takeaway:
        'Exit code 1 plus a log line naming a missing input means the application rejected its configuration, so fix the template or ConfigMap, not the image.',
    },
    checks: [
      {
        id: 'cka-5-2-backoff-q1',
        prompt:
          'A Pod has crashed for hours because an environment variable it reads from a ConfigMap was wrong. You fix the ConfigMap and nothing restarts for several minutes. What is the most likely reason?',
        options: [
          {
            id: 'a',
            label: 'The fix failed, because a correct fix restarts the container at once.',
            correct: false,
            explanation:
              'Backoff timing, not the fix, decides when the kubelet retries. Wait for the next retry or recreate the Pod before you judge the fix.',
          },
          {
            id: 'b',
            label: 'The restart backoff is at its cap, 300 seconds by default or less if the node sets a lower cap.',
            correct: true,
            explanation:
              'Correct. After many crashes the kubelet waits the full capped delay; the next container then reads the corrected value.',
          },
          {
            id: 'c',
            label: 'Kubernetes stops restarting a container after ten failures.',
            correct: false,
            explanation:
              'Under restartPolicy Always the kubelet keeps retrying with capped backoff; there is no ten-failure limit.',
          },
        ],
      },
    ],
    parentAnchor: 'diagnosing-crashloopbackoff-and-exit-evidence',
    parentSectionTitle: 'Diagnosing CrashLoopBackOff and Exit Evidence',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [POD_LIFECYCLE],
  },
  {
    id: 'cka-5-2-exit-codes',
    number: 4,
    title: 'Exit Codes Classify, Logs Explain',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An exit code narrows the cause without proving it: a process can exit with any code. By convention 1 is a generic application error, 127 is a command a shell could not find, 137 is SIGKILL and 143 is SIGTERM, the usual stop signal. Exit 0 is success, yet a container whose effective restart policy is Always restarts anyway, so a command that finishes at once ends in CrashLoopBackOff. For 137, read the termination reason: OOMKilled means a memory limit was enforced.',
    workedExample: {
      title: 'Separate OOM from other kills',
      language: 'bash',
      code: [
        'kubectl -n shop describe pod worker-6b2d1 | grep -A 5 "Last State"',
        '#   Last State:  Terminated',
        '#     Reason:    OOMKilled',
        '#     Exit Code: 137',
      ].join('\n'),
      takeaway:
        'Reason OOMKilled says a memory limit was enforced; check the container and Pod-level limits to see which. Exit code 137 alone would not say even that.',
    },
    checks: [
      {
        id: 'cka-5-2-exit-q1',
        prompt:
          'A Deployment container with no restartPolicy of its own runs echo done and exits 0 every time. Its Pod shows CrashLoopBackOff. Why?',
        options: [
          {
            id: 'a',
            label: 'Exit 0 is reported as a failure inside Deployments.',
            correct: false,
            explanation:
              'Exit 0 is still success. The restart comes from the restart policy, not from a misread exit code.',
          },
          {
            id: 'b',
            label: 'The Pod template must use restartPolicy Always, and this container inherits it, so the kubelet restarts the finished container with backoff.',
            correct: true,
            explanation:
              'Correct. A long-running workload needs a foreground process; run-to-completion work belongs in a Job.',
          },
          {
            id: 'c',
            label: 'The image is missing its entrypoint.',
            correct: false,
            explanation:
              'A missing command usually gives 127, or fails before the process starts. This container ran its command and finished cleanly.',
          },
        ],
      },
    ],
    parentAnchor: 'diagnosing-crashloopbackoff-and-exit-evidence',
    parentSectionTitle: 'Diagnosing CrashLoopBackOff and Exit Evidence',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [
      POD_LIFECYCLE,
      {
        title: 'Kubernetes Docs: Assign Memory Resources to Containers and Pods',
        url: 'https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/',
      },
    ],
  },
  {
    id: 'cka-5-2-image-pull',
    number: 5,
    title: 'Read the Pull Error, Then Fix the Template',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'ErrImagePull reports a failed pull and ImagePullBackOff is the kubelet waiting before it tries again; one failed pull is enough to reach it, and repeated failures stretch the wait up to 300 seconds. Neither status names the cause: a wrong tag, missing credentials, an unreachable registry and a rate limit all produce them. The Failed Event text tells them apart. Fix the image or pull Secret on the owning controller; deleting the Pod only recreates it from the same broken template.',
    workedExample: {
      title: 'Find and fix a bad tag',
      language: 'bash',
      code: [
        'kubectl -n shop describe pod web-9a1c2 | grep -A 5 "Failed to pull"',
        '# Failed to pull image "nginx:1.255": ... nginx:1.255: not found',
        'kubectl -n shop set image deployment/web web=nginx:1.25',
        'kubectl -n shop rollout status deployment/web',
      ].join('\n'),
      takeaway:
        'The Event said the tag does not exist, so the repair is a valid tag on the Deployment, not a pull Secret.',
    },
    checks: [
      {
        id: 'cka-5-2-pull-q1',
        prompt: 'A Pod shows ImagePullBackOff. What does that status alone prove?',
        options: [
          {
            id: 'a',
            label: 'The image tag does not exist.',
            correct: false,
            explanation:
              'Authentication failures, network problems and rate limits produce the same status. Read the Event text first.',
          },
          {
            id: 'b',
            label: 'The registry requires credentials.',
            correct: false,
            explanation:
              'That is only one of several causes; the status does not distinguish them.',
          },
          {
            id: 'c',
            label: 'Pulls have failed and the kubelet is backing off; the cause is in the Event.',
            correct: true,
            explanation:
              'Correct. The short status says where startup stopped, and the Failed Event message says why.',
          },
        ],
      },
    ],
    parentAnchor: 'fixing-image-and-registry-failures',
    parentSectionTitle: 'Fixing Image and Registry Failures',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [IMAGES],
  },
  {
    id: 'cka-5-2-cached-private-images',
    number: 6,
    title: 'A Cached Private Image Still Needs Credentials',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Since Kubernetes 1.35, image pull credential verification (KubeletEnsureSecretPulledImages) is beta and on by default. For an image the kubelet pulled with credentials, it reuses the cached copy only for a Pod whose credentials pulled it before. Otherwise IfNotPresent pulls again and Never fails with ErrImageNeverPull. The default policy, NeverVerifyPreloadedImages, skips images placed on the node outside the kubelet, including images present when the feature was first enabled.',
    workedExample: {
      title: 'Give the second workload its own credentials',
      language: 'bash',
      code: [
        'kubectl -n shop describe pod worker-4e7a0 | grep -A 5 "Failed to pull"',
        '# ... unauthorized',
        'kubectl -n shop patch deployment worker -p \'{"spec":{"template":{"spec":{"imagePullSecrets":[{"name":"regcred"}]}}}}\'',
      ].join('\n'),
      takeaway:
        'Patching the Pod template rolls out new Pods that present regcred, which is what the kubelet now checks.',
    },
    checks: [
      {
        id: 'cka-5-2-cached-q1',
        prompt:
          'The kubelet pulled a private image for Deployment api with regcred. Deployment worker uses the same image with imagePullPolicy IfNotPresent and no pull Secret, on the same nodes. What happens on a Kubernetes 1.37 cluster with default kubelet settings and no node-level registry credentials?',
        options: [
          {
            id: 'a',
            label: 'worker starts from the cached image, because the image is already on the node.',
            correct: false,
            explanation:
              'That was the old behaviour. The kubelet now checks the credentials before it reuses a cached image that needed them.',
          },
          {
            id: 'b',
            label: 'worker fails to pull, because the kubelet re-pulls without credentials and the registry refuses.',
            correct: true,
            explanation:
              'Correct. With imagePullPolicy Never it would fail with ErrImageNeverPull instead. Add regcred to the worker Pod template, or to its ServiceAccount and then recreate the Pods.',
          },
          {
            id: 'c',
            label: 'worker borrows regcred from api, because they share a namespace.',
            correct: false,
            explanation:
              'Pull Secrets apply only to the Pods that reference them, directly or through their ServiceAccount.',
          },
        ],
      },
    ],
    parentAnchor: 'fixing-image-and-registry-failures',
    parentSectionTitle: 'Fixing Image and Registry Failures',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [IMAGES],
  },
  {
    id: 'cka-5-2-missing-config',
    number: 7,
    title: 'Who Rejected the Configuration?',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Ask whether Kubernetes rejected the dependency or the application rejected the data. A missing ConfigMap or Secret mounted as a volume leaves the Pod in ContainerCreating with a FailedMount Event. A required environment reference to a missing object or key shows CreateContainerConfigError, a reason that also covers other settings such as runAsNonRoot, so read its message. A reference marked optional: true does not block startup, and neither does a key only the application expects; the application may then exit with a log line naming the input.',
    workedExample: {
      title: 'Create the missing object in the right namespace',
      language: 'bash',
      code: [
        'kubectl -n shop get pod config-app -o yaml | grep -A 3 configMap',
        'kubectl -n shop get configmap app-settings',
        'kubectl -n shop create configmap app-settings --from-literal=key=value',
        'kubectl -n shop wait --for=condition=Ready pod/config-app --timeout=90s',
      ].join('\n'),
      takeaway:
        'Without -n shop, the get could search another namespace and report a false negative.',
    },
    checks: [
      {
        id: 'cka-5-2-config-q1',
        prompt:
          'A container reads DB_PASSWORD from secretKeyRef to Secret db-creds, which does not exist. What STATUS do you expect?',
        options: [
          {
            id: 'a',
            label: 'CreateContainerConfigError, with the Pod phase still Pending.',
            correct: true,
            explanation:
              'Correct. The kubelet cannot build the container\'s environment, so it never starts the process; the waiting message names the Secret.',
          },
          {
            id: 'b',
            label: 'Running, with DB_PASSWORD set to an empty string.',
            correct: false,
            explanation:
              'Only a reference marked optional: true is skipped when missing. This required reference blocks startup.',
          },
          {
            id: 'c',
            label: 'CrashLoopBackOff with exit code 1.',
            correct: false,
            explanation:
              'Exit codes need a started process. This container never started.',
          },
        ],
      },
    ],
    parentAnchor: 'debugging-configuration-secrets-and-runtime-inputs',
    parentSectionTitle: 'Debugging Configuration, Secrets, and Runtime Inputs',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Configure a Pod to Use a ConfigMap',
        url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/',
      },
      {
        title: 'Kubernetes Docs: Secrets',
        url: 'https://kubernetes.io/docs/concepts/configuration/secret/',
      },
    ],
  },
  {
    id: 'cka-5-2-rollout-undo',
    number: 8,
    title: 'Roll Back First, Then Reconcile the Manifest',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'A stalled rolling update can leave old Pods serving while the newest ReplicaSet\'s Pods fail, within maxUnavailable; Recreate removes them first. Check the strategy and available replicas. The Deployment does not roll back on its own. kubectl rollout undo restores the previous Pod template. Since kubectl 1.36 it warns when the Deployment carries the last-applied-configuration annotation that kubectl apply writes: the rollback does not update it. If the bad revision came from apply, fix the manifest and apply it, or the next apply brings the failure back.',
    workedExample: {
      title: 'Trace, roll back, verify',
      language: 'bash',
      code: [
        'kubectl -n shop describe deployment web | grep -A 10 Conditions',
        'kubectl -n shop get rs -l app=web',
        'kubectl -n shop rollout undo deployment/web',
        '# Warning: resource ... was previously managed with \'kubectl apply\'. ...',
        'kubectl -n shop rollout status deployment/web',
      ].join('\n'),
      takeaway:
        'The warning does not block the rollback; it reminds you that the file and the live object now disagree.',
    },
    checks: [
      {
        id: 'cka-5-2-undo-q1',
        prompt:
          'You applied web.yaml with a broken image, then ran rollout undo. Later a teammate re-applies the unchanged web.yaml. What happens?',
        options: [
          {
            id: 'a',
            label: 'Nothing, because rollout undo also rewrote web.yaml.',
            correct: false,
            explanation:
              'kubectl never edits your files, and the rollback does not update the last-applied annotation either.',
          },
          {
            id: 'b',
            label: 'The broken image returns, because the manifest still holds it.',
            correct: true,
            explanation:
              'Correct. Fix the manifest and apply it after the emergency rollback so the file, the annotation and the live object agree.',
          },
          {
            id: 'c',
            label: 'kubectl refuses the apply until the annotation is deleted.',
            correct: false,
            explanation:
              'The apply proceeds. The 1.36 warning appears on rollout undo, not on apply.',
          },
        ],
      },
    ],
    parentAnchor: 'tracing-deployment-rollout-failures',
    parentSectionTitle: 'Tracing Deployment Rollout Failures',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [
      DEPLOYMENTS,
      {
        title: 'Kubernetes Docs: Performing a Rolling Update',
        url: 'https://kubernetes.io/docs/tasks/run-application/update-deployment-rolling/',
      },
    ],
  },
  {
    id: 'cka-5-2-probe-roles',
    number: 9,
    title: 'Each Probe Has One Job',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A probe fails only after failureThreshold consecutive failures. A failed liveness or startup probe makes the kubelet stop the container; its restart policy decides whether it restarts. A failed readiness probe sets Ready to False: the EndpointSlice marks the address not ready and Services stop sending it normal traffic. A startup probe holds the other two back until slow initialisation finishes. A liveness check during a 30-second warmup can restart the container repeatedly, which looks like CrashLoopBackOff.',
    workedExample: {
      title: 'Protect a slow start',
      language: 'yaml',
      code: [
        'startupProbe:',
        '  httpGet: {path: /health, port: 8080}',
        '  periodSeconds: 5',
        '  failureThreshold: 12   # up to 60s to start',
        'livenessProbe:',
        '  httpGet: {path: /health, port: 8080}',
        '  periodSeconds: 10',
        'readinessProbe:',
        '  httpGet: {path: /ready, port: 8080}',
      ].join('\n'),
      takeaway:
        'Liveness and readiness begin only after the startup probe succeeds, so warmup no longer triggers restarts.',
    },
    checks: [
      {
        id: 'cka-5-2-probe-q1',
        prompt:
          'A Pod has been Running for ten minutes with zero restarts and healthy logs. Its startup probe succeeded long ago, its Ready condition is False, and its Service sends it no traffic. Which probe is failing?',
        options: [
          {
            id: 'a',
            label: 'Liveness.',
            correct: false,
            explanation:
              'A liveness probe that kept failing past its threshold would have stopped the container, and Ready False is readiness evidence.',
          },
          {
            id: 'b',
            label: 'Readiness.',
            correct: true,
            explanation:
              'Correct. Readiness failures mark the endpoint not ready without a restart; read the Unhealthy Events and the configured path and port.',
          },
          {
            id: 'c',
            label: 'Startup.',
            correct: false,
            explanation:
              'The startup probe already succeeded, so it no longer runs.',
          },
        ],
      },
    ],
    parentAnchor: 'readiness-liveness-and-probe-caused-failures',
    parentSectionTitle: 'Readiness, Liveness, and Probe-Caused Failures',
    labId: CKA_MODULE_5_2_LAB_ID,
    labUrl: CKA_MODULE_5_2_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Liveness, Readiness, and Startup Probes',
        url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
      },
      {
        title: 'Kubernetes Docs: Configure Liveness, Readiness and Startup Probes',
        url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/',
      },
    ],
  },
];

export const CKA_MODULE_5_2_PACK: DailyPack = {
  id: 'cka-module-5.2',
  title: 'CKA Application Failures',
  subtitle:
    'Nine 3–5 minute units from CKA Module 5.2 — startup checkpoints, crash evidence, image pulls, configuration, rollouts, and probes.',
  parentModulePath: CKA_MODULE_5_2_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_5_2_PARENT_TITLE,
  labId: CKA_MODULE_5_2_LAB_ID,
  labUrl: CKA_MODULE_5_2_LAB_URL,
  units: CKA_MODULE_5_2_UNITS,
};
