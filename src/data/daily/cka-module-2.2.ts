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
          'A task says the Deployment api must run two replicas. Its ReplicaSet api-<hash> currently wants four. What do you change?',
        options: [
          {
            id: 'a',
            label: 'Delete two of the Pods by hand to reach two replicas.',
            correct: false,
            explanation:
              'Editing the lowest layer fixes a symptom at most. The Deployment keeps reconciling the count it declares, so its ReplicaSet creates Pods to get back to four.',
          },
          {
            id: 'b',
            label: 'Scale the ReplicaSet to two, since it manages the Pods.',
            correct: false,
            explanation:
              'The ReplicaSet does manage the Pods, but the Deployment owns the desired count. Scaling a Deployment-owned ReplicaSet fights the parent controller, and reconciliation can overwrite the change.',
          },
          {
            id: 'c',
            label: 'Scale the Deployment to two; its ReplicaSet follows.',
            correct: true,
            explanation:
              'kubectl scale deployment api --replicas=2 changes the parent spec. The Deployment reconciles its current ReplicaSet, which deletes two Pods to match.',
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
      'You change the image of a three-replica Deployment and the new Pods never become Ready. Whether users notice depends on the update strategy. RollingUpdate is the default, and it replaces Pods gradually. Two settings set its budget: maxSurge limits how many extra non-terminating Pods the controller can target above the desired count, and maxUnavailable sets how much availability it may give up during the rollout. Both default to 25%. The controller rounds surge up and unavailability down, so at three replicas the defaults allow one extra Pod and zero unavailable. Old Pods that the strategy keeps running still count as available, and Kubernetes does not undo the rollout for you: the decision to repair or undo stays yours.',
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
          'A Deployment runs ten replicas with the default RollingUpdate settings, and you set a new image. How many non-terminating Pods can the controller target, and how many of the ten desired replicas must it keep available?',
        options: [
          {
            id: 'a',
            label: 'Up to 12 non-terminating Pods, with at least 7 available.',
            correct: false,
            explanation:
              'This rounds the wrong way. The controller rounds surge up and unavailability down, so 2.5 becomes 3 extra Pods and 2 replicas it may give up, which keeps at least 8 of the ten available.',
          },
          {
            id: 'b',
            label: 'Up to 13 non-terminating Pods, with at least 8 available.',
            correct: true,
            explanation:
              'Both defaults are 25%, which is 2.5 at ten replicas. The controller rounds surge up to 3 extra non-terminating Pods above the ten, and unavailability down to 2, so at least 8 of the ten desired replicas stay available.',
          },
          {
            id: 'c',
            label: 'Up to 12 non-terminating Pods, with at least 8 available.',
            correct: false,
            explanation:
              'Rounding both values down keeps unavailability right but shrinks the surge. The controller rounds surge up, so 2.5 extra Pods becomes 3, a target of 13.',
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
          'You paused a Deployment and saved three template edits. Ten minutes later no new ReplicaSet has appeared, and the old Pods still run the old template. What is missing?',
        options: [
          {
            id: 'a',
            label: 'A resume, since paused edits wait until you resume the rollout.',
            correct: true,
            explanation:
              'Pausing saves template edits while deferring their rollout. Resuming starts one rollout for the combined template; check rollout status afterwards.',
          },
          {
            id: 'b',
            label: 'A scale step, since pausing also froze the replica count.',
            correct: false,
            explanation:
              'Pause only batches template rollouts. A paused Deployment can still scale, and its existing ReplicaSets can still replace Pods.',
          },
          {
            id: 'c',
            label: 'A repeat of the edits, since pausing discarded them.',
            correct: false,
            explanation:
              'Pausing keeps the template edits you save; it only defers their rollout. Repeating them changes nothing until you resume.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PAUSE_STRATEGY.anchor,
    parentSectionTitle: SECTION_PAUSE_STRATEGY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, ROLLOUT_PAUSE],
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
        'Release whose data format the old version cannot read\n' +
        'strategy.type: Recreate\n' +
        '  1. old ReplicaSet scaled down; wait until old Pods stop\n' +
        '  2. new ReplicaSet scaled up; new Pods start\n' +
        '  between 1 and 2: no Pods serve, a planned outage',
      takeaway:
        'The deciding fact is whether the versions may overlap; Recreate buys no overlap at the price of downtime, and RollingUpdate keeps availability only when overlap is safe.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-when-versions-cannot-overlap-q1',
        prompt:
          'A stateless API with readiness probes gets a backward-compatible change, and the team wants to keep serving during the update. Which plan fits?',
        options: [
          {
            id: 'a',
            label: 'Recreate, so old and new versions do not run together.',
            correct: false,
            explanation:
              'Avoiding overlap only matters when the versions cannot run together. Here they can, and Recreate would stop every old Pod first, causing an outage nobody needs.',
          },
          {
            id: 'b',
            label: 'RollingUpdate, since running both versions together is safe here.',
            correct: true,
            explanation:
              'Under RollingUpdate old and new Pods are expected to overlap. With a backward-compatible change that overlap is safe, and the API keeps serving during the update.',
          },
          {
            id: 'c',
            label: 'Recreate, which keeps old Pods until new ones are ready.',
            correct: false,
            explanation:
              'Recreate works the other way round: it scales the old ReplicaSets down and waits for their Pods to stop before it starts the new ones.',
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
      'During an image update, your kubectl rollout status command exits nonzero, and you have to decide whether the release has failed. The command waits for the latest rollout and exits nonzero when the wait fails, for two different reasons. With --timeout, your terminal stops waiting when its own time runs out; the controller may still be reconciling. Progressing=True can mean the rollout is making progress or has completed, so it does not tell you which. Separately, the Deployment has a progress deadline, 600 seconds by default; when the controller reports Progressing=False with reason ProgressDeadlineExceeded, rollout status detects it and exits nonzero. Neither one deletes the Deployment or undoes it: Kubernetes keeps reconciling and leaves the repair or undo to you. The Available condition does not settle it either, because a Deployment can meet its minimum availability with old Pods while the update is stuck. Read the conditions, then the ReplicaSets, then the Pods.',
    workedExample: {
      title: 'The controller reports a stall',
      language: 'text',
      code:
        '$ kubectl rollout status deployment/nginx\n' +
        '(exits nonzero)\n' +
        'Deployment conditions:  Available=True  Progressing=False (ProgressDeadlineExceeded)\n' +
        'Old Pods:               still serving; the Deployment is not undone',
      takeaway:
        'Here the controller itself reported the stall, yet nothing was undone: Available=True comes from the old Pods, and repairing or undoing the update is your decision.',
    },
    checks: [
      {
        id: 'cka-2-2-r2-timeout-is-not-a-verdict-q1',
        prompt:
          'During an image update, kubectl rollout status --timeout=10s times out in your terminal after ten seconds. Progressing is still True, and several old Pods are serving. What does the timeout tell you?',
        options: [
          {
            id: 'a',
            label: 'Kubernetes gave up on the release and rolled it back for you.',
            correct: false,
            explanation:
              'Kubernetes does not undo a rollout on its own. Even after the progress deadline it keeps reconciling and leaves the decision to repair or undo to you.',
          },
          {
            id: 'b',
            label: 'The release worked, since the old Pods still count as available.',
            correct: false,
            explanation:
              'A Deployment can meet its Available condition with old Pods while the update is stuck. Check the new template’s replica counts before calling a release complete.',
          },
          {
            id: 'c',
            label: 'Your terminal stopped waiting; the rollout’s outcome is still open.',
            correct: true,
            explanation:
              'The timeout ends the client’s wait, not the rollout; the controller may still be reconciling. Progressing=True can mean progress or completion, so the condition reason and the ReplicaSets’ replica counts are the next evidence.',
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
