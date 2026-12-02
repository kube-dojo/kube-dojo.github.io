import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'cka-2.2-deployments';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-2.2-deployments';

const DEPLOYMENTS = {
  title: 'Kubernetes Docs: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const REPLICASETS = {
  title: 'Kubernetes Docs: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const ROLLOUT_STATUS = {
  title: 'Kubernetes Docs: kubectl rollout status',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-2-2-selector-contract',
    number: 1,
    title: 'Match the selector to the Pod template',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'An apps/v1 Deployment needs a selector that matches the labels under spec.template.metadata. Labels on the Deployment itself do not label its Pods. The API server rejects mismatched template labels, and the selector is immutable after creation. Give controllers distinct selectors so a ReplicaSet cannot claim an unowned Pod meant for another workload.',
    workedExample: {
      title: 'Read the selector and the template labels',
      language: 'bash',
      code: 'kubectl get deployment webapp -o yaml',
      takeaway:
        'Compare spec.selector with spec.template.metadata.labels. A Deployment can add template labels as long as the template still matches the selector.',
    },
    checks: [
      {
        id: 'cka-2-2-selector-contract-q1',
        prompt: 'A new Deployment selects app=web, but only its top-level metadata has that label. What should you change?',
        options: [
          {
            id: 'a',
            label: 'Add app=web to the Pod template labels.',
            correct: true,
            explanation: 'The selector is matched against the Pod template labels.',
          },
          {
            id: 'b',
            label: 'Add app=web to the Deployment annotations.',
            correct: false,
            explanation: 'Annotations do not participate in label matching.',
          },
        ],
      },
    ],
    parentAnchor: 'deployment-ownership-desired-state-with-delegation',
    parentSectionTitle: 'Deployment Ownership: Desired State With Delegation',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, REPLICASETS],
  },
  {
    id: 'cka-2-2-scale-owner',
    number: 2,
    title: 'Scale the Deployment you own',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A Deployment owns its ReplicaSets, and a ReplicaSet creates Pods from its template to match its desired count. Look at owner references to confirm that chain. Scaling a stable Deployment changes the size of its active ReplicaSet without a new template revision. The Deployment can overwrite a manual scale of its child ReplicaSet.',
    workedExample: {
      title: 'Watch desired and available replicas converge',
      language: 'bash',
      code: [
        'kubectl scale deployment webapp --replicas=5',
        'kubectl rollout status deployment/webapp --timeout=2m',
        'kubectl get deployment webapp',
        'kubectl get rs -l app=webapp',
      ].join('\n'),
      takeaway: 'The same ReplicaSet should now be scaled to five. If availability lags, inspect its Pods.',
    },
    checks: [
      {
        id: 'cka-2-2-scale-owner-q1',
        prompt: 'How do you add two more copies of the running template to a stable, three-replica Deployment?',
        options: [
          {
            id: 'a',
            label: 'Set the active ReplicaSet to five replicas.',
            correct: false,
            explanation: 'The owning Deployment still asks for three and can undo the child edit.',
          },
          {
            id: 'b',
            label: 'Set the Deployment to five replicas.',
            correct: true,
            explanation: 'The Deployment owns the desired count and scales its ReplicaSet to match.',
          },
        ],
      },
    ],
    parentAnchor: 'scaling-and-editing-without-losing-the-controller-model',
    parentSectionTitle: 'Scaling and Editing Without Losing the Controller Model',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, REPLICASETS],
  },
  {
    id: 'cka-2-2-rolling-budget',
    number: 3,
    title: 'Calculate the rolling update budget',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'RollingUpdate defaults to 25% surge and 25% unavailable. Round surge up and unavailability down. At three desired replicas, that gives one surge replica and zero unavailable replicas. The new Pod must become available before the controller gives up one of the three healthy old replicas. Account separately for Pods that still consume resources during termination.',
    workedExample: {
      title: 'Apply the rounding rules to three replicas',
      language: 'text',
      code: [
        'Desired: 3',
        'Surge: ceil(3 × 0.25) = 1',
        'Unavailable: floor(3 × 0.25) = 0',
      ].join('\n'),
      takeaway: 'Check whether the cluster has enough capacity to place one more Pod.',
    },
    checks: [
      {
        id: 'cka-2-2-rolling-budget-q1',
        prompt: 'With three available old Pods and default strategy settings, the first surge Pod never becomes available. What should the controller preserve?',
        options: [
          {
            id: 'a',
            label: 'All three available old replicas.',
            correct: true,
            explanation: 'The unavailability allowance rounds down to zero.',
          },
          {
            id: 'b',
            label: 'Only two available old replicas.',
            correct: false,
            explanation: 'Rounding up applies to surge. The default unavailability allowance for three replicas is zero.',
          },
        ],
      },
    ],
    parentAnchor: 'rolling-updates-and-rollbacks',
    parentSectionTitle: 'Rolling Updates and Rollbacks',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS],
  },
  {
    id: 'cka-2-2-revision-undo',
    number: 4,
    title: 'Inspect the revision before undoing',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Rollout history comes from retained ReplicaSets. Inspect a candidate revision to check its image and other template fields. A targeted undo copies the template back and can reuse its ReplicaSet. The restored template can receive a new revision number, so read history again before a second undo. Any database changes or external configuration changes need their own recovery.',
    workedExample: {
      title: 'Inspect revision 2, then restore and verify it',
      language: 'bash',
      code: [
        'kubectl rollout history deployment/webapp --revision=2',
        'kubectl rollout undo deployment/webapp --to-revision=2',
        'kubectl rollout status deployment/webapp --timeout=2m',
        "kubectl get deployment webapp -o jsonpath='{.spec.template.spec.containers[0].image}'",
      ].join('\n'),
      takeaway: 'Run undo only after the history shows the template you intend to restore.',
    },
    checks: [
      {
        id: 'cka-2-2-revision-undo-q1',
        prompt: 'After restoring revision 2, history lists the restored template under revision 4. What explains this?',
        options: [
          {
            id: 'a',
            label: 'The rollback selected a different image.',
            correct: false,
            explanation: 'The revision number alone does not identify an image. Read the current template to check it.',
          },
          {
            id: 'b',
            label: 'The controller made a retained template current under a newer revision.',
            correct: true,
            explanation: 'Undo restores a template, and reconciling that template can advance its revision number.',
          },
        ],
      },
    ],
    parentAnchor: 'rolling-updates-and-rollbacks',
    parentSectionTitle: 'Rolling Updates and Rollbacks',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS],
  },
  {
    id: 'cka-2-2-pause-and-resume',
    number: 5,
    title: 'Apply related template edits in one rollout',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Pause a Deployment before making related Pod template edits, then resume it once they are ready. The edits are stored while paused, but the controller defers rolling them out. Existing ReplicaSets can still replace Pods. kubectl refuses to undo a paused Deployment, so resume first when you need to roll back.',
    workedExample: {
      title: 'Batch an environment change and a resource change',
      language: 'bash',
      code: [
        'kubectl rollout pause deployment/webapp',
        'kubectl set env deployment/webapp WORKLOAD_MODE=practice',
        'kubectl set resources deployment/webapp -c nginx --requests=cpu=100m',
        'kubectl rollout resume deployment/webapp',
        'kubectl rollout status deployment/webapp --timeout=2m',
      ].join('\n'),
      takeaway: 'After resume, expect one rollout for the final template. Verify its status before moving on.',
    },
    checks: [
      {
        id: 'cka-2-2-pause-and-resume-q1',
        prompt: 'You edited a paused Deployment. Its spec shows the changes, but the ReplicaSet list is unchanged. What should you do when ready to release?',
        options: [
          {
            id: 'a',
            label: 'Resume the Deployment and watch its rollout.',
            correct: true,
            explanation: 'The controller can roll out the saved template once the Deployment is resumed.',
          },
          {
            id: 'b',
            label: 'Edit the existing ReplicaSet to match the changed spec.',
            correct: false,
            explanation: 'The Deployment owns the template and should manage its rollout.',
          },
        ],
      },
    ],
    parentAnchor: 'pause-resume-and-strategy-choice',
    parentSectionTitle: 'Pause, Resume, and Strategy Choice',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS],
  },
  {
    id: 'cka-2-2-progress-deadline',
    number: 6,
    title: 'Tell a watch timeout from a rollout stall',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The client watch timeout limits how long your terminal waits. The Deployment progress deadline measures how long the controller sees no progress. If Progressing is False with reason ProgressDeadlineExceeded, the controller reported the deadline and rollout status returns a nonzero exit. The controller does not automatically roll back. Compare the ReplicaSets and inspect the failing Pods before deciding how to recover.',
    workedExample: {
      title: 'Read the controller condition after a client timeout',
      language: 'bash',
      code: [
        'kubectl describe deployment webapp',
        'kubectl get rs -l app=webapp',
        'kubectl get pods -l app=webapp',
      ].join('\n'),
      takeaway: 'Look for ProgressDeadlineExceeded on the Deployment and identify which ReplicaSet needs investigation.',
    },
    checks: [
      {
        id: 'cka-2-2-progress-deadline-q1',
        prompt: 'A 10-second rollout status watch times out, and old Pods remain available. Which evidence would show the controller reported its own deadline?',
        options: [
          {
            id: 'a',
            label: 'The watch ended with a nonzero exit status.',
            correct: false,
            explanation: 'The client can exit because its own wait time elapsed.',
          },
          {
            id: 'b',
            label: 'Progressing=False with reason ProgressDeadlineExceeded.',
            correct: true,
            explanation: 'This is the condition the Deployment controller writes for a missed progress deadline.',
          },
        ],
      },
    ],
    parentAnchor: 'diagnosing-stuck-rollouts',
    parentSectionTitle: 'Diagnosing Stuck Rollouts',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, ROLLOUT_STATUS],
  },
];

export const CKA_MODULE_2_2_PACK: DailyPack = {
  id: 'cka-module-2.2',
  title: 'CKA Deployments & ReplicaSets',
  subtitle: 'Six units from Module 2.2 on ownership, scaling, rolling updates, undo, pause and rollout diagnosis.',
  parentModulePath: '/k8s/cka/part2-workloads-scheduling/module-2.2-deployments/',
  parentModuleTitle: 'Module 2.2: Deployments & ReplicaSets',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
