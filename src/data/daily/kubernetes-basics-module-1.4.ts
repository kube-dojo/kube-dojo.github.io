/**
 * Daily Dojo pack for Kubernetes Basics Module 1.4 (Deployments - Managing Applications), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Kubernetes Basics 1.4 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.4-deployments/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_ARCHITECTURE = {
  anchor: 'deployment-architecture',
  title: 'Deployment Architecture',
};
const SECTION_CREATING = {
  anchor: 'creating-deployments',
  title: 'Creating Deployments',
};
const SECTION_SCALING = {
  anchor: 'scaling-and-self-healing',
  title: 'Scaling and self-healing',
};
const SECTION_ROLLOUTS = {
  anchor: 'rolling-updates-and-rollbacks',
  title: 'Rolling Updates and Rollbacks',
};
const SECTION_STUCK = {
  anchor: 'worked-example-reading-a-stuck-rollout',
  title: 'Worked example: reading a stuck rollout',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const PODS = { title: 'Kubernetes documentation: Pods', url: 'https://kubernetes.io/docs/concepts/workloads/pods/' };
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const REPLICASET = {
  title: 'Kubernetes documentation: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const DEPLOYMENT_API = {
  title: 'Kubernetes API reference: Deployment',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/',
};
const OWNERS = {
  title: 'Kubernetes documentation: Owners and Dependents',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/',
};
const RESOURCES = {
  title: 'Kubernetes documentation: Resource Management for Pods and Containers',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
};
const LABELS = {
  title: 'Kubernetes documentation: Labels and Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/',
};
const APPS_VALIDATION = {
  title: 'Kubernetes v1.37.0 source: apps validation',
  url: `${K8S_SOURCE}/pkg/apis/apps/validation/validation.go`,
};
const REPLICASET_CONTROLLER = {
  title: 'Kubernetes v1.37.0 source: ReplicaSet controller',
  url: `${K8S_SOURCE}/pkg/controller/replicaset/replica_set.go`,
};
const DEPLOYMENT_SYNC = {
  title: 'Kubernetes v1.37.0 source: Deployment controller sync',
  url: `${K8S_SOURCE}/pkg/controller/deployment/sync.go`,
};
const KUBECTL_ROLLBACK = {
  title: 'Kubernetes v1.37.0 source: kubectl rollback',
  url: `${K8S_SOURCE}/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go`,
};
const IMAGE_MANAGER = {
  title: 'Kubernetes v1.37.0 source: kubelet image manager',
  url: `${K8S_SOURCE}/pkg/kubelet/images/image_manager.go`,
};
const IMAGES = { title: 'Kubernetes documentation: Images', url: 'https://kubernetes.io/docs/concepts/containers/images/' };
const ROLLOUT_HISTORY = {
  title: 'kubectl reference: kubectl rollout history',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_history/',
};
const ROLLOUT_UNDO = {
  title: 'kubectl reference: kubectl rollout undo',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_undo/',
};
const ROLLOUT_STATUS = {
  title: 'kubectl reference: kubectl rollout status',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/',
};
const KUBECTL_APPLY = {
  title: 'kubectl reference: kubectl apply',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/',
};
const KUBECTL_DESCRIBE = {
  title: 'kubectl reference: kubectl describe',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/',
};
const KUBECTL_GET = {
  title: 'kubectl reference: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const KUBECTL = { title: 'Kubernetes documentation: kubectl', url: 'https://kubernetes.io/docs/reference/kubectl/' };
const KUBECTL_SET_IMAGE = {
  title: 'kubectl reference: kubectl set image',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/',
};
const DEBUG_PODS = {
  title: 'Kubernetes documentation: Debug Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/',
};
const DEBUG_RUNNING_POD = {
  title: 'Kubernetes documentation: Debug Running Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-4-r2-who-replaces-a-pod',
    number: 1,
    title: 'Who Replaces a Deleted Pod',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A Pod is deleted while you troubleshoot, and you want to know whether Kubernetes replaces it. A Deployment records what you want: the desired replica count, the Pod template, the selector and the update strategy. Underneath it, a ReplicaSet compares its replica count with its current Pods and creates or deletes Pods to close the gap. So when a Pod that belongs to a Deployment is deleted, the ReplicaSet requests a replacement. A standalone Pod has no such controller: when it is deleted, no controller asks for another one. A container crash is a different event. With restartPolicy: Always, the kubelet restarts the container inside its existing Pod. A replacement Pod is not finished once it is requested, though. The scheduler still needs a suitable node for it, and it still has to become ready.',
    workedExample: {
      title: 'Three events, three outcomes',
      language: 'text',
      code:
        'Standalone Pod deleted         no controller asks for a new Pod\n' +
        'Container crashes in a Pod     kubelet restarts it inside that Pod\n' +
        '(restartPolicy: Always)\n' +
        'Deployment Pod deleted         its ReplicaSet requests a new Pod',
      takeaway:
        'The deleted Deployment Pod gets a replacement because its ReplicaSet counts Pods, the deleted standalone Pod gets none, and the crashed container is restarted inside the Pod it already has.',
    },
    checks: [
      {
        id: 'k8s-basics-1-4-r2-who-replaces-a-pod-q1',
        prompt:
          'Your Deployment asks for five replicas. While troubleshooting, a teammate deletes two of its Pods. What brings the count back to five?',
        options: [
          {
            id: 'a',
            label: 'The kubelet restarts the two deleted Pods on their nodes.',
            correct: false,
            explanation:
              'The kubelet restarts a crashed container inside its existing Pod, but your two Pods were deleted, so new Pods have to come from the controller that counts Pods.',
          },
          {
            id: 'b',
            label: 'You have to create the two Pods again yourself.',
            correct: false,
            explanation:
              'That is what happens to a standalone Pod, which has no controller. Your Pods belong to a Deployment, so its ReplicaSet sees that two are missing.',
          },
          {
            id: 'c',
            label: 'The ReplicaSet creates two new Pods to close the gap.',
            correct: true,
            explanation:
              'The ReplicaSet compares its replica count with its current Pods and creates Pods to close the gap. Your new Pods still need a node and still have to become ready.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ARCHITECTURE.anchor,
    parentSectionTitle: SECTION_ARCHITECTURE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT_API, REPLICASET, DEPLOYMENT, OWNERS, PODS, POD_LIFECYCLE, RESOURCES, PROBES],
  },
  {
    id: 'k8s-basics-1-4-r2-selector-matches-template',
    number: 2,
    title: 'When the Selector Misses the Template',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You write a Deployment manifest and want the API to accept it. A Deployment manifest can set labels in three places. The selector lists the labels to match. The Pod template sets the labels on each Pod. The Deployment object can also carry labels of its own, which help you list Deployments. The rule is about the first two: the API rejects a Deployment whose selector does not match its template labels, and a matching label on the Deployment itself does not satisfy that check. So you settle the selector and the template together before you create the Deployment, because the selector is immutable. A live Deployment that needs a different selector calls for a replacement Deployment with distinct matching labels, since overlapping selectors can make controllers fight over the same Pods.',
    workedExample: {
      title: 'A label in the wrong place',
      language: 'yaml',
      code:
        'metadata:\n' +
        '  name: web\n' +
        '  labels:\n' +
        '    app: web\n' +
        'spec:\n' +
        '  selector:\n' +
        '    matchLabels:\n' +
        '      app: web\n' +
        '  template:\n' +
        '    metadata:\n' +
        '      labels:\n' +
        '        app: frontend',
      takeaway:
        'The Deployment’s own label matches the selector, but the template label does not, so the API rejects this manifest until the selector and the template agree.',
    },
    checks: [
      {
        id: 'k8s-basics-1-4-r2-selector-matches-template-q1',
        prompt:
          'You apply a new Deployment whose selector uses app: frontend and whose Pod template uses app: backend. Its own metadata also says app: frontend. What happens?',
        options: [
          {
            id: 'a',
            label: 'The API rejects it, as the selector misses the template labels.',
            correct: true,
            explanation:
              'The selector has to match the Pod template labels. In your manifest it does not, so the API rejects it and the Deployment is not created.',
          },
          {
            id: 'b',
            label: 'It is created, as its own label already matches the selector.',
            correct: false,
            explanation:
              'A label on the Deployment object helps you list Deployments, but the API’s check compares your selector with the Pod template labels.',
          },
          {
            id: 'c',
            label: 'It is created, but runs no Pods until the template matches.',
            correct: false,
            explanation:
              'You meet the mismatch when you apply: the API rejects the manifest, so no Deployment is left waiting for matching Pods.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-4-r2-selector-matches-template-q2',
        prompt:
          'A live Deployment selects app: web. Your team now wants it to select app: checkout instead. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Edit the Deployment’s selector and apply it again.',
            correct: false,
            explanation:
              'The selector is immutable after the Deployment is created, so editing it in place does not get you a new selector.',
          },
          {
            id: 'b',
            label: 'Change the Pod template labels to app: checkout.',
            correct: false,
            explanation:
              'Your template labels would then miss the selector, and the API rejects a Deployment whose selector does not match its template labels.',
          },
          {
            id: 'c',
            label: 'Plan a replacement Deployment with new matching labels.',
            correct: true,
            explanation:
              'The selector is immutable, so your new selector needs a new Deployment whose selector and template use the new, distinct labels.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CREATING.anchor,
    parentSectionTitle: SECTION_CREATING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT, APPS_VALIDATION, LABELS],
  },
  {
    id: 'k8s-basics-1-4-r2-scale-through-deployment',
    number: 3,
    title: 'Scale Through the Deployment',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You scale a Deployment, and a teammate later changes its ReplicaSet directly; you want to know which count wins. Scaling changes the replica count, not the Pod template. In a steady Deployment with one active ReplicaSet, raising the count from one to three asks that ReplicaSet for two more Pods from the same template, and no new revision starts. Deleting one of those Pods uses the same count logic: the ReplicaSet asks for a replacement, and the scheduler then needs capacity to place it. The ReplicaSet is a child that the Deployment controls, and the Deployment reconciles its intended count through its ReplicaSets. So if someone changes the ReplicaSet’s count directly, the Deployment can set it back. The Deployment’s count is the durable input for scaling.',
    workedExample: {
      title: 'One count wins',
      language: 'text',
      code:
        'Deployment web    replicas 1 -> 3\n' +
        'ReplicaSet        1 -> 3 Pods, same template, no new revision\n' +
        '\n' +
        'Teammate sets the ReplicaSet to 1\n' +
        'Deployment web    still asks for 3, so the ReplicaSet is set back to 3',
      takeaway:
        'Both changes went through the same ReplicaSet, and the Deployment’s count decided the result each time.',
    },
    checks: [
      {
        id: 'k8s-basics-1-4-r2-scale-through-deployment-q1',
        prompt:
          'Your Deployment asks for three replicas. A teammate scales its ReplicaSet down to one and leaves the Deployment alone. What happens to the count?',
        options: [
          {
            id: 'a',
            label: 'It stays at one until the next template change.',
            correct: false,
            explanation:
              'A template change starts a rollout, but the count does not wait for one: your Deployment reconciles its intended count through its ReplicaSets.',
          },
          {
            id: 'b',
            label: 'The Deployment adopts one as its new desired count.',
            correct: false,
            explanation:
              'Your Deployment’s count is the input and the ReplicaSet is its child, not the other way round, so the durable way to scale down is the Deployment’s count.',
          },
          {
            id: 'c',
            label: 'It returns to three, the count the Deployment requests.',
            correct: true,
            explanation:
              'Your Deployment controls the ReplicaSet and reconciles its count to the three replicas it requests.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-4-r2-scale-through-deployment-q2',
        prompt:
          'A steady Deployment runs three replicas from one active ReplicaSet. You scale the Deployment to five. What do you expect in its ReplicaSets?',
        options: [
          {
            id: 'a',
            label: 'A new ReplicaSet appears, since a new revision starts.',
            correct: false,
            explanation:
              'Your scaling alone does not produce a new template revision; a change to the Pod template is what starts one.',
          },
          {
            id: 'b',
            label: 'The same ReplicaSet grows to five Pods from its template.',
            correct: true,
            explanation:
              'Scaling asks your active ReplicaSet for two more Pods from the same template, and the scheduler then needs capacity to place them.',
          },
          {
            id: 'c',
            label: 'An old and a new ReplicaSet split the five Pods between them.',
            correct: false,
            explanation:
              'A count change can be spread across ReplicaSets during an active rolling update, but your Deployment is steady, with one active ReplicaSet.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SCALING.anchor,
    parentSectionTitle: SECTION_SCALING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT, REPLICASET, REPLICASET_CONTROLLER, RESOURCES, DEPLOYMENT_SYNC],
  },
  {
    id: 'k8s-basics-1-4-r2-rollout-budget',
    number: 4,
    title: 'Read the Rollout Budget',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You change a Deployment’s image and want to predict how many old and new Pods you will see during the rollout. A change to the Pod template starts a rollout. With the RollingUpdate strategy, the Deployment can grow the new ReplicaSet while it shrinks the old one, inside a budget you set. maxSurge is how many extra replicas the controller may request above the desired count. maxUnavailable is how many of the desired replicas the rollout can allow to be unavailable. A new Pod counts as available after it has been ready for minReadySeconds; when that field is zero, as soon as it is ready. Put together, maxSurge: 1 with maxUnavailable: 0 lets the controller add one new Pod, but it cannot give up an available old Pod until the new one becomes available.',
    workedExample: {
      title: 'Three replicas, one surge, zero unavailable',
      language: 'text',
      code:
        'Desired 3   maxSurge 1   maxUnavailable 0\n' +
        'Up to 3 + 1 = 4 replicas, at least 3 - 0 = 3 available\n' +
        '\n' +
        'Step 1   old: 3 available   new: 1 starting\n' +
        'Step 2   the new Pod becomes available\n' +
        'Step 3   old: 2 available   new: 1 available',
      takeaway:
        'The surge of one lets a new Pod start beside the three old ones, and zero unavailable means the controller removes an old Pod after a new one is available, not before.',
    },
    checks: [
      {
        id: 'k8s-basics-1-4-r2-rollout-budget-q1',
        prompt:
          'A healthy three-replica Deployment uses maxSurge: 1 and maxUnavailable: 0. You change its image, and the first new Pod stays unready. What do you expect in the two ReplicaSets?',
        options: [
          {
            id: 'a',
            label: 'Old: two available Pods. New: one unready Pod.',
            correct: false,
            explanation:
              'Removing an old replica to make room is what zero surge with a positive unavailable allowance permits. Your rollout allows zero unavailable, so your old Pods stay available.',
          },
          {
            id: 'b',
            label: 'Old: three available Pods. New: one unready Pod.',
            correct: true,
            explanation:
              'In your rollout the surge lets one new Pod start, and with zero unavailable the controller cannot give up an available old Pod until the new one becomes available.',
          },
          {
            id: 'c',
            label: 'Old: zero Pods. New: three unready Pods.',
            correct: false,
            explanation:
              'Terminating the old Pods before creating the new ones is how the Recreate strategy upgrades. Your rolling update with zero unavailable keeps the old Pods available.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ROLLOUTS.anchor,
    parentSectionTitle: SECTION_ROLLOUTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT],
  },
  {
    id: 'k8s-basics-1-4-r2-what-undo-restores',
    number: 5,
    title: 'What Undo Brings Back',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A release went wrong after you had scaled the Deployment, and you want to know what an undo brings back. kubectl rollout history lists the revisions a Deployment has retained, and kubectl rollout undo restores a previous Pod template; --to-revision selects a retained revision explicitly. Two details matter. First, the restored template gets a new revision number rather than its old one. Second, undo restores the template, not the replica count: the count you set by scaling stays in the Deployment. So after an undo, the image and the replica count are separate things to compare. Undo restores the image reference written in the template. An image digest fixes the image identity, while a moving tag, or a configuration change outside the template, can leave the application behaving differently even after the template is restored.',
    workedExample: {
      title: 'Undo after a scale and a bad release',
      language: 'text',
      code:
        'Revision 1   image A          (you later scale the Deployment to 3)\n' +
        'Revision 2   image B          rollout stalls\n' +
        '\n' +
        'kubectl rollout undo deployment/web\n' +
        'Revision 3   image A again    replicas still 3',
      takeaway:
        'Undo brought back revision 1’s template as revision 3, and the replica count stayed at three because undo leaves the count alone.',
    },
    checks: [
      {
        id: 'k8s-basics-1-4-r2-what-undo-restores-q1',
        prompt:
          'You created web with one replica and later scaled it to three. A new image then stalled the rollout, so you run kubectl rollout undo deployment/web. What do you get?',
        options: [
          {
            id: 'a',
            label: 'The earlier template under a new revision number, with three replicas.',
            correct: true,
            explanation:
              'Undo restores the previous Pod template and records it as a new revision, while the replica count you set by scaling stays in your Deployment.',
          },
          {
            id: 'b',
            label: 'The earlier template under a new revision number, with one replica.',
            correct: false,
            explanation:
              'Undo restores the Pod template, not the replica count, so the count of three you set by scaling stays in your Deployment.',
          },
          {
            id: 'c',
            label: 'The earlier template under its old revision number, with three replicas.',
            correct: false,
            explanation:
              'The template and the count are right, but undo records the restored template as a new revision, so your history shows it with a new number.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ROLLOUTS.anchor,
    parentSectionTitle: SECTION_ROLLOUTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT, ROLLOUT_HISTORY, ROLLOUT_UNDO, KUBECTL_ROLLBACK, DEPLOYMENT_SYNC, IMAGES],
  },
  {
    id: 'k8s-basics-1-4-r2-stuck-rollout-cause',
    number: 6,
    title: 'Follow a Stuck Rollout to Its Cause',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Your kubectl apply was accepted, but the rollout has not finished, and you want to know why. When progress stops for the configured deadline, the Deployment reports Progressing=False with reason ProgressDeadlineExceeded, and Kubernetes leaves the release in place rather than undoing it. That condition tells you progress stalled; the new ReplicaSet’s Pod tells you why. No node assigned and a FailedScheduling Event: the scheduler’s reason and the Pod’s requests against available capacity come first. A node assigned and an image pull failure in its Events: the image reference or registry access is in question. Container started but the Pod stays unready: the readiness probe and the application come first. With an image that cannot be pulled and a viable previous revision, you can correct the image or undo, then check the image and available replicas.',
    workedExample: {
      title: 'Three reads, from condition to cause',
      language: 'text',
      code:
        'kubectl describe deployment web   Available: 3, Updated: 1,\n' +
        '                                  progress deadline exceeded\n' +
        'kubectl get rs -l app=web         old: 3 ready   new: 1 Pod, 0 ready\n' +
        'kubectl describe pod web-new      node assigned, Events show\n' +
        '                                  an image pull failure',
      takeaway:
        'The Deployment shows that progress stalled, the ReplicaSets show which Pod is new, and that Pod’s Events point at the image rather than at scheduling.',
    },
    checks: [
      {
        id: 'k8s-basics-1-4-r2-stuck-rollout-cause-q1',
        prompt: 'A rollout has stalled past its deadline, and the new ReplicaSet’s Pod still has no node assigned. What do you check first?',
        options: [
          {
            id: 'a',
            label: 'The image reference, and whether the registry is reachable.',
            correct: false,
            explanation:
              'An image pull failure belongs to a Pod that already has a node; yours has no node yet, so the question is why it was not placed.',
          },
          {
            id: 'b',
            label: 'The scheduler’s reason, and its requests against capacity.',
            correct: true,
            explanation:
              'A FailedScheduling Event gives you the scheduler’s reason, and the Pod’s requests against available capacity show whether it can fit.',
          },
          {
            id: 'c',
            label: 'The readiness probe, and how the application responds.',
            correct: false,
            explanation:
              'That check fits a Pod whose container started but stays unready; yours has no node yet.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-4-r2-stuck-rollout-cause-q2',
        prompt:
          'After an image change, the Deployment reports ProgressDeadlineExceeded, and the new Pod’s Events show an image pull failure. The previous revision was viable. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Wait, since Kubernetes undoes the release after the deadline.',
            correct: false,
            explanation:
              'Kubernetes reports the condition without undoing the release, so your stalled revision stays until you change it.',
          },
          {
            id: 'b',
            label: 'Apply the same image again to restart the rollout.',
            correct: false,
            explanation:
              'The Pod’s Events already point at the image, so applying the same image again leaves you with the image that failed to pull.',
          },
          {
            id: 'c',
            label: 'Correct the image or undo, then verify image and replicas.',
            correct: true,
            explanation:
              'With your previous revision viable, correcting the image and undoing are both sound; then the resulting image, available replicas and the application show you whether the release is healthy.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STUCK.anchor,
    parentSectionTitle: SECTION_STUCK.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      DEPLOYMENT,
      ROLLOUT_STATUS,
      KUBECTL_APPLY,
      KUBECTL_DESCRIBE,
      KUBECTL_GET,
      KUBECTL,
      DEBUG_PODS,
      RESOURCES,
      PROBES,
      KUBECTL_SET_IMAGE,
      IMAGE_MANAGER,
      DEBUG_RUNNING_POD,
      IMAGES,
    ],
  },
];

export const KUBERNETES_BASICS_MODULE_1_4_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.4',
  title: 'Deployments',
  subtitle: 'See who replaces a Pod, keep the selector and template in step, and follow a stalled rollout to its cause.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.4: Deployments - Managing Applications',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
