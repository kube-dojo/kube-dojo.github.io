/**
 * Daily Dojo pack for Philosophy & Design Module 1.2 (Declarative vs Imperative - The Philosophy), written
 * to docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per lesson outcome, in
 * lesson section order; each unit has one original item and one variant that takes the same decision from
 * the same idea sentences in a different situation (Q9). Every idea, example, correct option and
 * explanation rests on SUPPORTED claims of the accepted Declarative vs Imperative claim set; the
 * unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/philosophy-design/module-1.2-declarative-vs-imperative/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_APPROACHES = { anchor: 'the-two-approaches', title: 'The Two Approaches' };
const SECTION_LOOP = { anchor: 'the-reconciliation-loop', title: 'The Reconciliation Loop' };
const SECTION_TRAP = { anchor: 'the-imperative-trap', title: 'The Imperative Trap' };
const SECTION_OWNERSHIP = {
  anchor: 'reading-ownership-in-a-declarative-failure',
  title: 'Reading Ownership in a Declarative Failure',
};

const K8S = 'https://kubernetes.io/docs';
const K8S_OBJECTS = {
  title: 'Kubernetes documentation: Objects in Kubernetes',
  url: `${K8S}/concepts/overview/working-with-objects/kubernetes-objects/`,
};
const K8S_DECLARATIVE = {
  title: 'Kubernetes documentation: Declarative management of objects using configuration files',
  url: `${K8S}/tasks/manage-kubernetes-objects/declarative-config/`,
};
const K8S_IMPERATIVE = {
  title: 'Kubernetes documentation: Managing objects using imperative commands',
  url: `${K8S}/tasks/manage-kubernetes-objects/imperative-command/`,
};
const K8S_DEPLOYMENT = { title: 'Kubernetes documentation: Deployments', url: `${K8S}/concepts/workloads/controllers/deployment/` };
const K8S_REPLICASET = { title: 'Kubernetes documentation: ReplicaSet', url: `${K8S}/concepts/workloads/controllers/replicaset/` };
const K8S_SCALE = { title: 'kubectl reference: kubectl scale', url: `${K8S}/reference/kubectl/generated/kubectl_scale/` };
const K8S_APPLY = { title: 'kubectl reference: kubectl apply', url: `${K8S}/reference/kubectl/generated/kubectl_apply/` };
const GIT_LOG = { title: 'Git documentation: git-log', url: 'https://git-scm.com/docs/git-log' };
const K8S_CONTROLLER = { title: 'Kubernetes documentation: Controllers', url: `${K8S}/concepts/architecture/controller/` };
const K8S_PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: `${K8S}/concepts/configuration/liveness-readiness-startup-probes/`,
};
const K8S_SCHEDULER = { title: 'Kubernetes documentation: Kubernetes Scheduler', url: `${K8S}/concepts/scheduling-eviction/kube-scheduler/` };
const K8S_POD_LIFECYCLE = { title: 'Kubernetes documentation: Pod Lifecycle', url: `${K8S}/concepts/workloads/pods/pod-lifecycle/` };
const K8S_NAMES = {
  title: 'Kubernetes documentation: Object Names and IDs',
  url: `${K8S}/concepts/overview/working-with-objects/names/`,
};
const K8S_OWNERS = {
  title: 'Kubernetes documentation: Owners and Dependents',
  url: `${K8S}/concepts/overview/working-with-objects/owners-dependents/`,
};
const K8S_DEPLOYMENT_API = {
  title: 'Kubernetes API reference: Deployment',
  url: `${K8S}/reference/kubernetes-api/workload-resources/deployment-v1/`,
};
const K8S_CONFIGMAP = { title: 'Kubernetes documentation: ConfigMaps', url: `${K8S}/concepts/configuration/configmap/` };
const K8S_SECRET_ENV = {
  title: 'Kubernetes documentation: Distribute Credentials Securely Using Secrets',
  url: `${K8S}/tasks/inject-data-application/distribute-credentials-secure/#define-container-environment-variables-using-secret-data`,
};
const K8S_IMAGES = { title: 'Kubernetes documentation: Images', url: `${K8S}/concepts/containers/images/` };
const K8S_DEBUG_PODS = { title: 'Kubernetes documentation: Debug Pods', url: `${K8S}/tasks/debug/debug-application/debug-pods/` };
const K8S_CORE_TYPES = {
  title: 'Kubernetes 1.37.0 source: core/v1 API types',
  url: 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/core/v1/types.go',
};
const K8S_ROLLOUT_STATUS = {
  title: 'kubectl reference: kubectl rollout status',
  url: `${K8S}/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/`,
};

const units: readonly DailyUnit[] = [
  {
    id: 'pd-1-2-r1-what-the-method-changes',
    number: 1,
    title: 'What the Creation Method Changes',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You and another team each run a web Deployment, one created with commands and one from a manifest, and you want to know what that difference changes. An imperative operation asks the system to perform an action now; a declarative operation supplies the desired configuration, and both can act on Kubernetes API objects. Either way the Deployment is an API object, and the ReplicaSet controller acts on its desired count and current Pods, so it can reconcile a Deployment whichever method created it. What differs is the record: a reviewed manifest keeps the intended count for a future apply or rebuild, while an unrecorded command leaves no change in the manifest or its Git history.',
    workedExample: {
      title: 'Same controller, different record',
      language: 'text',
      code:
        'What you submit          a command to change the count  |  a file that declares the count\n' +
        'Where teammates review   whatever record you keep       |  the manifest and its commits\n' +
        'A managed Pod is deleted the ReplicaSet controller      |  the same ReplicaSet controller',
      takeaway:
        'The controller reacts the same way to both Deployments; the manifest changes how your team records and reapplies the intended count.',
    },
    checks: [
      {
        id: 'pd-1-2-r1-what-the-method-changes-q1',
        prompt:
          'You and another team run identical Deployments of three replicas. You created yours with imperative commands, and the other team applied a manifest. Each Deployment loses one managed Pod. What does the ReplicaSet controller do?',
        options: [
          {
            id: 'a',
            label: 'It replaces the lost Pod in both Deployments.',
            correct: true,
            explanation:
              'Both Deployments are API objects with a desired count, and the ReplicaSet controller acts on that count and the current Pods, however you created them.',
          },
          {
            id: 'b',
            label: 'It replaces the Pod for the other team, not for you.',
            correct: false,
            explanation:
              'A manifest changes how a team records and reapplies intent; the controller acts on the desired count in the API for your Deployment too.',
          },
          {
            id: 'c',
            label: 'It waits in both until each of you repeats the creation step.',
            correct: false,
            explanation:
              'You do not need to reapply or rerun anything when a Pod disappears; the ReplicaSet controller already works toward the desired count.',
          },
        ],
      },
      {
        id: 'pd-1-2-r1-what-the-method-changes-q2',
        variantOf: 'pd-1-2-r1-what-the-method-changes-q1',
        prompt:
          'You created a Deployment with an imperative command, and a later kubectl scale set its desired count in the API to four. No manifest records it. One of its managed Pods is deleted. What happens?',
        options: [
          {
            id: 'a',
            label: 'The Pod stays missing, since no file records four.',
            correct: false,
            explanation:
              'Your scale set the desired count in the API, and both methods give the controllers a target there, so no file is needed for the replacement.',
          },
          {
            id: 'b',
            label: 'The Pod stays missing until you scale to four again.',
            correct: false,
            explanation:
              'You do not need to repeat the command; the desired count of four is already in the API, and the ReplicaSet controller works toward it.',
          },
          {
            id: 'c',
            label: 'A new Pod replaces it, since the API holds four.',
            correct: true,
            explanation:
              'Your scale set the desired count in the API, and the ReplicaSet controller acts on that count, so it creates a replacement however the Deployment began.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_APPROACHES.anchor,
    parentSectionTitle: SECTION_APPROACHES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_LOG, K8S_OBJECTS, K8S_DEPLOYMENT, K8S_REPLICASET, K8S_SCALE, K8S_DECLARATIVE, K8S_IMPERATIVE],
  },
  {
    id: 'pd-1-2-r1-predict-the-replacement',
    number: 2,
    title: 'Predict What Happens After Pods Are Lost',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You delete a managed Pod, or a node holding some of a Deployment’s Pods loses power, and you want to predict what Kubernetes does. A controller observes current state and acts to move it toward the desired state stored in the API, and the ReplicaSet controller creates or removes Pods to match its desired count. Losing Pods leaves the desired count where it was, so when the ReplicaSet detects the shortfall it creates replacements, and a replacement is a new Pod with a new UID. A replacement still has to schedule and become ready: it can stay unscheduled if it cannot fit on a node, or unready if startup or readiness checks fail.',
    workedExample: {
      title: 'One Pod deleted',
      language: 'text',
      code:
        'Before          desired 3, available 3; you delete one managed Pod\n' +
        'Desired count   still 3\n' +
        'ReplicaSet      creates a replacement Pod with a new UID\n' +
        'Available 3     once the replacement schedules and becomes ready',
      takeaway:
        'Deleting a Pod changes the current state, not the desired count, so the ReplicaSet makes a new Pod, and availability returns when that Pod is ready.',
    },
    checks: [
      {
        id: 'pd-1-2-r1-predict-the-replacement-q1',
        prompt:
          'You manage a Deployment from a manifest that declares three replicas, and three Pods are available. You delete one managed Pod. What happens to the desired count and the missing Pod?',
        options: [
          {
            id: 'a',
            label: 'The desired count drops to two until you apply again.',
            correct: false,
            explanation:
              'Deleting your Pod leaves the desired count at three, and the ReplicaSet creates a replacement when it detects the shortfall.',
          },
          {
            id: 'b',
            label: 'The desired count stays three, and a new Pod replaces it.',
            correct: true,
            explanation:
              'Your deletion changes the current Pods, not the desired count, so the ReplicaSet creates a new Pod, with a new UID, toward three.',
          },
          {
            id: 'c',
            label: 'The desired count stays three, and the deleted Pod returns.',
            correct: false,
            explanation:
              'The count does stay three, but the ReplicaSet creates a new Pod with a new UID rather than bringing back the one you deleted.',
          },
        ],
      },
      {
        id: 'pd-1-2-r1-predict-the-replacement-q2',
        variantOf: 'pd-1-2-r1-predict-the-replacement-q1',
        prompt:
          'You manage a Deployment from a manifest that declares three replicas, and the node running two of its Pods loses power. Once Kubernetes detects the loss, what does the ReplicaSet controller do?',
        options: [
          {
            id: 'a',
            label: 'It lowers the desired count to the one Pod left.',
            correct: false,
            explanation:
              'Your Deployment’s desired count stays in the API at three; losing Pods changes the current state, not the target.',
          },
          {
            id: 'b',
            label: 'It waits for you to apply the manifest again.',
            correct: false,
            explanation:
              'You do not need to reapply when Pods disappear; the ReplicaSet controller already works toward the desired count stored in the API.',
          },
          {
            id: 'c',
            label: 'It creates replacement Pods toward the desired three.',
            correct: true,
            explanation:
              'Your desired count of three remains in the API, so the ReplicaSet creates replacements; scheduling capacity and startup determine whether they become available.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LOOP.anchor,
    parentSectionTitle: SECTION_LOOP.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_CONTROLLER, K8S_PROBES, K8S_OBJECTS, K8S_NAMES, K8S_SCHEDULER, K8S_DEPLOYMENT, K8S_REPLICASET, K8S_POD_LIFECYCLE],
  },
  {
    id: 'pd-1-2-r1-make-a-live-change-last',
    number: 3,
    title: 'Keep a Live Change Through the Next Release',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You scaled a Deployment by hand during a spike, and the release pipeline later applies its manifest. A live scale sets the desired count in the API, but if the team later applies a file that still declares the old count, it can reverse that scale. The trap is a temporary command that becomes an unrecorded release change. So when a direct change should last, you record the live change and review the intended replica value in the manifest before the release path applies its file again.',
    workedExample: {
      title: 'A scale that a release reverses',
      language: 'text',
      code:
        'Spike     kubectl scale deployment web --replicas=10     live count 10\n' +
        'File      web-deployment.yaml still declares replicas: 3\n' +
        'Release   kubectl apply -f web-deployment.yaml          live count back to 3\n' +
        'Instead   a reviewed edit sets replicas: 10 in the file before the release',
      takeaway:
        'The release applied the count the file declared, so a lasting value belongs in the reviewed file before the next apply.',
    },
    checks: [
      {
        id: 'pd-1-2-r1-make-a-live-change-last-q1',
        prompt:
          'During a traffic spike you scaled web from three to ten replicas, and the team wants ten to stay, with no drop back to three. The next release applies web-deployment.yaml, which still declares three. How do you keep ten through that release?',
        options: [
          {
            id: 'a',
            label: 'Leave it, since the API already holds ten replicas.',
            correct: false,
            explanation:
              'Your scale set ten in the API, but the release applies a file that declares three, which can reverse your scale.',
          },
          {
            id: 'b',
            label: 'Change replicas to ten in the file through review.',
            correct: true,
            explanation:
              'The release applies the count your file declares, so a reviewed change to ten in the manifest lets the release keep ten.',
          },
          {
            id: 'c',
            label: 'Scale to ten again right after the release applies.',
            correct: false,
            explanation:
              'Your repeated command comes after the release has applied the three-replica file, which can reverse your scale first, and the change stays unrecorded.',
          },
        ],
      },
      {
        id: 'pd-1-2-r1-make-a-live-change-last-q2',
        variantOf: 'pd-1-2-r1-make-a-live-change-last-q1',
        prompt:
          'After an outage, your teammate scaled web from three to six replicas to restore capacity, and six should stay, with no drop back to three. A nightly job applies web-deployment.yaml, which declares three. What keeps six through tonight’s run?',
        options: [
          {
            id: 'a',
            label: 'Your teammate’s scale, which already set six in the API',
            correct: false,
            explanation:
              'Your teammate’s scale set six in the API, but tonight’s run applies a file that declares three, which can reverse it.',
          },
          {
            id: 'b',
            label: 'Rerunning the scale to six after each nightly apply',
            correct: false,
            explanation:
              'Each nightly apply of the three-replica file can reverse the scale before your rerun, and repeating the command keeps your change unrecorded.',
          },
          {
            id: 'c',
            label: 'A reviewed change to six in the manifest before the run',
            correct: true,
            explanation:
              'The nightly job applies the count your file declares, so recording six in the reviewed manifest keeps six after the run.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_TRAP.anchor,
    parentSectionTitle: SECTION_TRAP.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_DEPLOYMENT, K8S_REPLICASET, K8S_APPLY, K8S_SCALE, K8S_DECLARATIVE],
  },
  {
    id: 'pd-1-2-r1-trace-the-failure-to-its-template',
    number: 4,
    title: 'When a Replacement Repeats a Failure',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You see a Pod of your Deployment fail, and you wonder whether deleting it will help. A Deployment manages a ReplicaSet, which owns its Pods, and a Pod’s owner reference lets you follow that chain. A replacement gets its image and referenced configuration through its declared template, so if the template still supplies a bad setting, the next replacement can have the same problem. So you trace the Pod to its ReplicaSet and Deployment and inspect the template and its configuration references before deleting another Pod. A live edit inside a container can disappear when the container is replaced.',
    workedExample: {
      title: 'Following the owner chain',
      language: 'text',
      code:
        'Pod          owner reference: its ReplicaSet\n' +
        'ReplicaSet   owner reference: Deployment web\n' +
        'Deployment   Pod template: the image and configuration a replacement gets',
      takeaway:
        'A replacement repeats whatever its template supplies, so the template is where a repeating failure can be corrected.',
    },
    checks: [
      {
        id: 'pd-1-2-r1-trace-the-failure-to-its-template-q1',
        prompt:
          'You deleted a Pod of the web Deployment because it started with a bad environment setting. Its replacement starts with the same bad setting. What do you do next?',
        options: [
          {
            id: 'a',
            label: 'Correct the setting inside the running container',
            correct: false,
            explanation:
              'An edit inside your container can disappear when the container is replaced, and the next replacement still gets its setting from the template.',
          },
          {
            id: 'b',
            label: 'Follow owner references and inspect the Deployment’s template',
            correct: true,
            explanation:
              'Your replacement got its configuration through the template, so following owner references to the Deployment shows where the bad setting comes from.',
          },
          {
            id: 'c',
            label: 'Delete this Pod too and watch the next replacement',
            correct: false,
            explanation:
              'Your next replacement uses the same template, so while the template still supplies the bad setting, it can start with the same problem.',
          },
        ],
      },
      {
        id: 'pd-1-2-r1-trace-the-failure-to-its-template-q2',
        variantOf: 'pd-1-2-r1-trace-the-failure-to-its-template-q1',
        prompt:
          'Each new Pod of your web Deployment waits with ImagePullBackOff, including the replacement for a Pod you deleted. What do you do first?',
        options: [
          {
            id: 'a',
            label: 'Check the image reference in the Deployment’s template',
            correct: true,
            explanation:
              'Each replacement gets its image through the template, so you check the image reference there and read the pull error.',
          },
          {
            id: 'b',
            label: 'Delete this Pod too and watch the next replacement',
            correct: false,
            explanation:
              'Your next replacement gets its image through the same template, so it can wait with the same error until the image reference there is corrected.',
          },
          {
            id: 'c',
            label: 'Wait for the Deployment’s rollout to finish progressing',
            correct: false,
            explanation:
              'A progressing rollout is one reason for missing Pods, but your Pods waiting with ImagePullBackOff point you to the image reference in their template.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_OWNERSHIP.anchor,
    parentSectionTitle: SECTION_OWNERSHIP.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_CONFIGMAP, K8S_IMAGES, K8S_OWNERS, K8S_DEPLOYMENT, K8S_REPLICASET, K8S_POD_LIFECYCLE, K8S_ROLLOUT_STATUS, K8S_DEPLOYMENT_API, K8S_DEBUG_PODS, K8S_SECRET_ENV, K8S_CORE_TYPES],
  },
];

export const PHILOSOPHY_DECLARATIVE_VS_IMPERATIVE_PACK: DailyPack = {
  id: 'philosophy-design-module-1.2',
  title: 'Declarative vs Imperative',
  subtitle: 'Compare the two methods, predict replacements, keep a live change and trace a repeating failure.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.2: Declarative vs Imperative - The Philosophy',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
