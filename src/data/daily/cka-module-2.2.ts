/**
 * Daily Dojo pack for CKA Module 2.2 (Deployments & ReplicaSets), written to docs/daily-dojo/pack-spec.md
 * (#2278, #4143) on the model of the owner-approved CKA 2.1 pack. Unit ids are new: no unit id of the
 * withdrawn pack is reused. Every idea, example, correct option and explanation rests on SUPPORTED claims
 * of the accepted CKA 2.2 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/k8s/cka/part2-workloads-scheduling/module-2.2-deployments/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_OWNERSHIP = {
  anchor: 'deployment-ownership-desired-state-with-delegation',
  title: 'Deployment Ownership: Desired State With Delegation',
};
const SECTION_ROLLING = {
  anchor: 'rolling-updates-and-rollbacks',
  title: 'Rolling Updates and Rollbacks',
};
const SECTION_PAUSE_STRATEGY = {
  anchor: 'pause-resume-and-strategy-choice',
  title: 'Pause, Resume, and Strategy Choice',
};
const SECTION_STUCK = {
  anchor: 'diagnosing-stuck-rollouts',
  title: 'Diagnosing Stuck Rollouts',
};

const DEPLOYMENTS = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const REPLICASET = {
  title: 'Kubernetes documentation: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const DEPLOYMENT_API = {
  title: 'Kubernetes API reference: Deployment',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/',
};
const KUBECTL_SCALE = {
  title: 'kubectl reference: kubectl scale',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/',
};
const ROLLOUT_UNDO = {
  title: 'kubectl reference: kubectl rollout undo',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_undo/',
};
const ROLLOUT_PAUSE = {
  title: 'kubectl reference: kubectl rollout pause',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_pause/',
};
const KUBECTL_GET = {
  title: 'kubectl reference: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const ROLLOUT_STATUS = {
  title: 'kubectl reference: kubectl rollout status',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-2-2-r2-scale-the-owner',
    number: 1,
    title: 'Scale the Deployment, Not Its ReplicaSet',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When you list a Deployment’s objects, the ReplicaSet looks like the thing that makes the Pods, so it is tempting to change it. The ownership runs one level higher. A Deployment is a desired-state object that manages ReplicaSets, and each ReplicaSet manages the Pods that match its selector. The Deployment holds the replica count you asked for and keeps reconciling toward it. If you scale a ReplicaSet that belongs to a Deployment, you fight the parent controller, and reconciliation can overwrite your change. So change the object that owns the desired state: kubectl scale deployment changes the Deployment’s spec, and the current ReplicaSet then creates or deletes Pods to match.',
    workedExample: {
      title: 'Where the replica count lives',
      language: 'text',
      code:
        'Deployment nginx         replicas: 3   (desired state)\n' +
        '  ReplicaSet nginx-<hash>  wants 3      (owned by nginx)\n' +
        '    3 Pods\n' +
        '\n' +
        'kubectl scale deployment nginx --replicas=5\n' +
        '  -> Deployment replicas: 5, ReplicaSet wants 5, two Pods added',
      takeaway:
        'The count changes once, at the Deployment, and the ReplicaSet follows it; a change made only to the ReplicaSet can be overwritten by the Deployment.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-scale-the-owner-q1',
        prompt:
          'A task says the Deployment nginx must run five replicas. Its ReplicaSet nginx-<hash> currently wants three. What do you change?',
        options: [
          {
            id: 'a',
            label: 'Scale the ReplicaSet to five, since it creates the Pods.',
            correct: false,
            explanation:
              'The ReplicaSet does create the Pods, but the Deployment owns the desired count. Scaling a Deployment-owned ReplicaSet fights the parent controller, and reconciliation can overwrite the change.',
          },
          {
            id: 'b',
            label: 'Scale the Deployment to five; its ReplicaSet follows.',
            correct: true,
            explanation:
              'kubectl scale deployment nginx --replicas=5 changes the parent spec. The Deployment reconciles its current ReplicaSet, which creates two more Pods to match.',
          },
          {
            id: 'c',
            label: 'Start two more Pods by hand with the same labels.',
            correct: false,
            explanation:
              'Editing the lowest layer fixes a symptom at most. The Deployment keeps reconciling the count it declares, so the lasting change belongs in the Deployment.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_OWNERSHIP.anchor,
    parentSectionTitle: SECTION_OWNERSHIP.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, REPLICASET, KUBECTL_SCALE],
  },
  {
    id: 'cka-2-2-r2-rolling-update-budget',
    number: 2,
    title: 'What the Default Rolling Update Allows',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You change the image of a three-replica Deployment and the new Pods never become Ready. Whether users notice depends on the update strategy. RollingUpdate is the default, and it replaces Pods gradually. Two settings set its budget: maxSurge limits how many extra Pods the controller can target above the desired count, and maxUnavailable sets how much availability it may give up during the rollout. Both default to 25%. The controller rounds surge up and unavailability down, so at three replicas the defaults allow one extra Pod and zero unavailable. Old Pods that the strategy keeps running still count as available, and Kubernetes does not undo the rollout for you: the decision to repair or undo stays yours.',
    workedExample: {
      title: 'Work out the default budget',
      language: 'text',
      code:
        'replicas: 3, strategy: RollingUpdate (default settings)\n' +
        'maxSurge        25% of 3 = 0.75 -> rounds up   -> 1 extra Pod\n' +
        'maxUnavailable  25% of 3 = 0.75 -> rounds down -> 0 unavailable\n' +
        'New Pod never becomes Ready -> 3 old Pods keep running',
      takeaway:
        'With the defaults at three replicas, the rollout can add one new Pod but may not give up any availability, so a new Pod that never becomes Ready leaves the three old Pods serving.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-rolling-update-budget-q1',
        prompt:
          'A Deployment runs three replicas with the default strategy. You set a new image, and the first new Pod never becomes Ready. What happens to the application?',
        options: [
          {
            id: 'a',
            label: 'The three old Pods are removed first, so the app goes down.',
            correct: false,
            explanation:
              'Stopping old Pods before new ones start is what Recreate does. The default RollingUpdate at three replicas may give up zero availability, so the old Pods stay.',
          },
          {
            id: 'b',
            label: 'Kubernetes rolls the Deployment back to the old image itself.',
            correct: false,
            explanation:
              'Kubernetes keeps reconciling and leaves the decision to repair or undo to you. A stalled rollout stays stalled until you fix the template or undo it.',
          },
          {
            id: 'c',
            label: 'One extra Pod is tried while the three old Pods keep serving.',
            correct: true,
            explanation:
              'The 25% defaults round to one surge Pod and zero unavailable at three replicas. The old Pods still count as available while the new one fails to become Ready.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ROLLING.anchor,
    parentSectionTitle: SECTION_ROLLING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT_API, DEPLOYMENTS],
  },
  {
    id: 'cka-2-2-r2-history-before-undo',
    number: 3,
    title: 'Read the History Before You Undo',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A release went bad and you want an earlier version back. Undo is fast because the old work is still there: after a successful rollout, old ReplicaSets stay at zero replicas, so an undo can scale a retained ReplicaSet back up and the failed one down. The risk is picking the wrong target. kubectl rollout undo with no flag goes to the previous revision, which is not always the version you want, and a revision number alone does not identify a safe version, because an undo can create a new revision number and old entries may be pruned. So inspect a candidate with kubectl rollout history and --revision=N, then undo with --to-revision=N. Undo restores only the Pod template: it cannot revert a database migration the bad release made.',
    workedExample: {
      title: 'Choose the target, then undo',
      language: 'bash',
      code:
        'kubectl rollout history deployment/nginx\n' +
        'kubectl rollout history deployment/nginx --revision=2\n' +
        'kubectl rollout undo deployment/nginx --to-revision=2\n' +
        'kubectl rollout status deployment/nginx --timeout=2m',
      takeaway:
        'Reading revision 2 first shows which Pod template you are restoring, so the undo goes to the version you checked instead of whatever came last.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-history-before-undo-q1',
        prompt:
          'The current release is bad. The version you need is from two releases ago, and the history list does not make clear which revision ran it. What do you do first?',
        options: [
          {
            id: 'a',
            label: 'Inspect candidates with --revision=N, then undo to the right one.',
            correct: true,
            explanation:
              'kubectl rollout history with --revision=N shows a revision’s Pod template. Once you have found the version you need, kubectl rollout undo --to-revision=N restores it.',
          },
          {
            id: 'b',
            label: 'Run kubectl rollout undo with no flag to reach that version.',
            correct: false,
            explanation:
              'Without --to-revision, undo goes to the previous revision. Pressure makes the previous revision feel safe, but the version you need here is two releases back.',
          },
          {
            id: 'c',
            label: 'Undo to the revision number two lower than the current one.',
            correct: false,
            explanation:
              'A revision number alone does not identify a version: undo operations can create new revision numbers, and old entries may be pruned. Check the template first.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ROLLING.anchor,
    parentSectionTitle: SECTION_ROLLING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, ROLLOUT_UNDO],
  },
  {
    id: 'cka-2-2-r2-batch-with-pause',
    number: 4,
    title: 'One Release, One Rollout',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'One release often needs several changes: a new image, an environment variable and a resource request. Each of these is part of the Pod template, and any change to the template can trigger a rollout, so three separate edits can mean three rollouts and three revisions in the history. Pausing the Deployment lets you save template edits while deferring their rollout; resuming starts one rollout with all of them, which gives one revision for one release. Pause does not freeze everything: existing ReplicaSets can still replace Pods and the Deployment can still scale. The trade-off is a Deployment left paused by mistake, so check kubectl rollout status after you resume.',
    workedExample: {
      title: 'Batch two template edits',
      language: 'bash',
      code:
        'kubectl rollout pause deployment/nginx\n' +
        'kubectl set env deployment/nginx WORKLOAD_MODE=practice\n' +
        'kubectl set resources deployment/nginx -c nginx --requests=cpu=120m\n' +
        'kubectl rollout resume deployment/nginx\n' +
        'kubectl rollout status deployment/nginx --timeout=2m',
      takeaway:
        'Both edits are saved while the Deployment is paused, and resuming rolls them out together as one revision, which the status check then confirms.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-batch-with-pause-q1',
        prompt:
          'One release needs a new image, a new environment variable and new resource limits. You want a single rollout and a single revision. Which sequence gives you that?',
        options: [
          {
            id: 'a',
            label: 'Run the three set commands back to back; they become one revision.',
            correct: false,
            explanation:
              'Each command changes the Pod template, and any template change can start its own rollout. Speed does not group them; pausing does.',
          },
          {
            id: 'b',
            label: 'Scale to zero, make the three edits, then scale back up.',
            correct: false,
            explanation:
              'Scaling changes only the replica count. Each edit still changes the Pod template and can start its own rollout, and at zero replicas no Pod is serving meanwhile.',
          },
          {
            id: 'c',
            label: 'Pause, make the three edits, resume, then check rollout status.',
            correct: true,
            explanation:
              'While paused, the Deployment saves template edits without rolling them out. Resuming starts one rollout for the combined template, and the status check confirms that rollout finished.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PAUSE_STRATEGY.anchor,
    parentSectionTitle: SECTION_PAUSE_STRATEGY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, ROLLOUT_PAUSE, DEPLOYMENT_API],
  },
  {
    id: 'cka-2-2-r2-when-versions-cannot-overlap',
    number: 5,
    title: 'When Old and New Versions Cannot Overlap',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Before you pick an update strategy, ask one question: can the old and new versions run at the same time? With RollingUpdate, version overlap during a template update is expected, because new Pods start while old ones are still running. That is fine for a stateless API with backward-compatible changes, and it keeps availability. When the versions cannot overlap safely, for example because the new version changes storage or schema in a way the old one cannot handle, choose Recreate or redesign the release so both versions can coexist. Recreate scales down the old ReplicaSets and waits for their Pods to stop before it scales up the new one, with no surge. Plan for downtime during that update.',
    workedExample: {
      title: 'Two releases, two strategies',
      language: 'text',
      code:
        'Stateless API, backward-compatible change\n' +
        '  -> RollingUpdate: old and new Pods overlap, availability kept\n' +
        '\n' +
        'Release whose data format the old version cannot read\n' +
        '  -> Recreate: old Pods stop, then new Pods start, planned outage',
      takeaway:
        'The deciding fact is whether the versions may overlap; Recreate buys no overlap at the price of downtime, and RollingUpdate keeps availability only when overlap is safe.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-when-versions-cannot-overlap-q1',
        prompt:
          'A new release changes the data format so that the old version cannot read data the new one writes. Old and new Pods must not run together. Which update plan fits?',
        options: [
          {
            id: 'a',
            label: 'RollingUpdate with maxUnavailable: 0, so no request is lost.',
            correct: false,
            explanation:
              'Choosing RollingUpdate for availability before checking compatibility is a common mistake. Under RollingUpdate, old and new Pods are expected to overlap, which this release cannot allow.',
          },
          {
            id: 'b',
            label: 'Recreate, with a planned outage while the old Pods stop first.',
            correct: true,
            explanation:
              'Recreate waits for the old Pods to stop before scaling up the new ReplicaSet, so the versions do not overlap during the update. The cost is downtime you plan for.',
          },
          {
            id: 'c',
            label: 'Recreate, which starts the new Pods before the old ones stop.',
            correct: false,
            explanation:
              'Recreate works the other way round: it scales the old ReplicaSets down and waits for their Pods to stop, then starts the new ones. It allows no surge.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PAUSE_STRATEGY.anchor,
    parentSectionTitle: SECTION_PAUSE_STRATEGY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS],
  },
  {
    id: 'cka-2-2-r2-timeout-is-not-a-verdict',
    number: 6,
    title: 'A Status Timeout Is Not a Verdict',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'kubectl rollout status waits for the latest rollout and exits nonzero when the wait fails. There are two different reasons it can fail. With --timeout, your terminal stops waiting when its own time runs out, even while the controller is still working. Separately, the Deployment has a progress deadline, 600 seconds by default; when the controller reports Progressing=False with reason ProgressDeadlineExceeded, rollout status detects it and exits nonzero. Neither one deletes the Deployment or undoes it: Kubernetes keeps reconciling and leaves the repair or undo to you. The Available condition does not settle it either, because a Deployment can meet its minimum availability with old Pods while the update is stuck. Read the conditions, then the ReplicaSets, then the Pods.',
    workedExample: {
      title: 'A short wait on a slow rollout',
      language: 'text',
      code:
        '$ kubectl rollout status deployment/nginx --timeout=10s\n' +
        '(exits nonzero after ten seconds)\n' +
        'Deployment conditions:  Available=True  Progressing=True\n' +
        'Old Pods:               still serving',
      takeaway:
        'The terminal gave up, not the controller: Progressing is still True, and Available=True comes from the old Pods, so the next step is to inspect the new ReplicaSet and its Pods.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-timeout-is-not-a-verdict-q1',
        prompt:
          'kubectl rollout status --timeout=10s exits nonzero during an image update, but several old Pods are still serving traffic. What does the exit tell you?',
        options: [
          {
            id: 'a',
            label: 'Your terminal stopped waiting; the controller may still be working.',
            correct: true,
            explanation:
              'The timeout ends the client’s wait, not the rollout. The controller may still be reconciling, so read the Deployment conditions, ReplicaSets and Pods to find the stalled step.',
          },
          {
            id: 'b',
            label: 'Kubernetes gave up on the release and rolled it back for you.',
            correct: false,
            explanation:
              'Kubernetes does not undo a rollout on its own. Even after the progress deadline it keeps reconciling and leaves the decision to repair or undo to you.',
          },
          {
            id: 'c',
            label: 'The release worked, since the old Pods still count as available.',
            correct: false,
            explanation:
              'A Deployment can meet its Available condition with old Pods while the update is stuck. Check the new template’s replica counts before calling a release complete.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STUCK.anchor,
    parentSectionTitle: SECTION_STUCK.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ROLLOUT_STATUS, KUBECTL_GET, DEPLOYMENT_API, DEPLOYMENTS],
  },
];

export const CKA_MODULE_2_2_PACK: DailyPack = {
  id: 'cka-module-2.2',
  title: 'CKA Deployments & ReplicaSets',
  subtitle:
    'Six units from Module 2.2: scaling the owner, the rolling-update budget, undo, pause and resume, strategy choice and stuck rollouts.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 2.2: Deployments & ReplicaSets',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
