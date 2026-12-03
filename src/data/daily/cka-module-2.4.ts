import type { DailyPack, DailySource, DailyUnit } from './types';

const LAB_ID = 'cka-2.4-jobs-cronjobs';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-2.4-jobs-cronjobs';
const JOB_SECTION = 'Jobs: Completion Is the Desired State';
const COMPLETIONS_SECTION = 'Completions, Parallelism, and Work Shape';
const FAILURE_SECTION = 'Failure Handling, Deadlines, and Debugging Evidence';
const CRONJOB_SECTION = 'CronJobs: Scheduling Jobs Without Hiding the Job';
const JOBS: DailySource = {
  title: 'Kubernetes Jobs',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/job/',
};
const CRONJOBS: DailySource = {
  title: 'Kubernetes CronJobs',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/',
};
const CREATE_JOB: DailySource = {
  title: 'kubectl create job',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_job/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-2-4-completion',
    number: 1,
    title: 'Verify a one-off Job',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Use a Job when the task should finish. A Deployment keeps replicas running even after a process exits successfully. A Job counts successful pod exits and lets you wait on its Complete condition. With restartPolicy: Never, a failed pod can leave evidence while the Job controller creates another attempt. With OnFailure, the kubelet can restart a failed container in the same pod, so a single pod might represent several attempts. Begin with Job status, then find the actual pod before using its logs to interpret the outcome.',
    workedExample: {
      title: 'From Job condition to pod',
      language: 'bash',
      code: [
        'kubectl wait --for=condition=Complete job/checksum --timeout=90s',
        'kubectl get pods -l batch.kubernetes.io/job-name=checksum',
      ].join('\n'),
      takeaway: 'The condition proves the Job completed. The pod list identifies the attempts that produced the result.',
    },
    checks: [
      {
        id: 'cka-2-4-completion-q1',
        prompt: 'A one-off task exits successfully. Which controller represents that result as completion?',
        options: [
          { id: 'a', label: 'Deployment', correct: false, explanation: 'A Deployment maintains running replicas after their processes exit.' },
          { id: 'b', label: 'Job', correct: true, explanation: 'A Job counts successful pod exits toward the completion target.' },
        ],
      },
    ],
    parentAnchor: 'jobs-completion-is-the-desired-state',
    parentSectionTitle: JOB_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [JOBS],
  },
  {
    id: 'cka-2-4-indexes',
    number: 2,
    title: 'Give parallel workers distinct shards',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Completions specifies how many successes the Job needs. Parallelism specifies how many active pods the controller aims to maintain while work remains. For three known shards, Indexed mode assigns the values 0, 1 and 2. Read the value in the container from JOB_COMPLETION_INDEX, or inspect the pod label batch.kubernetes.io/job-completion-index. A retry can process the same index again. Give each shard a distinct output key and make writes to that key safe to repeat. Check succeeded pod indexes to establish which shards completed.',
    workedExample: {
      title: 'Three shards and two workers',
      language: 'yaml',
      code: ['spec:', '  completionMode: Indexed', '  completions: 3', '  parallelism: 2'].join('\n'),
      takeaway: 'The controller needs three successful indexes even though it aims to run two workers at once.',
    },
    checks: [
      {
        id: 'cka-2-4-indexes-q1',
        prompt: 'A worker for index 1 fails before finishing. Which success is still missing?',
        options: [
          { id: 'a', label: 'Index 1', correct: true, explanation: 'The failed pod does not satisfy index 1. A replacement can retry that index.' },
          { id: 'b', label: 'Index 3', correct: false, explanation: 'A replacement reuses the failed index. Indexes start at zero and end at completions minus one.' },
        ],
      },
    ],
    parentAnchor: 'completions-parallelism-and-work-shape',
    parentSectionTitle: COMPLETIONS_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [JOBS],
  },
  {
    id: 'cka-2-4-failure',
    number: 3,
    title: 'Read the reason a Job failed',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'BackoffLimitExceeded means counted pod failures or container restarts used the retry budget. DeadlineExceeded means the Job crossed its active deadline, which can include time spent waiting for a pod to schedule or pull its image. Both can end the Job with a Failed condition. See what the controller reports before changing either setting. FailureTarget may appear while pods are still terminating. Wait for the terminal Failed condition before starting a replacement that must avoid overlapping with the previous Job.',
    workedExample: {
      title: 'Read the terminal reason',
      language: 'bash',
      code: [
        'kubectl wait --for=condition=Failed job/import --timeout=90s',
        'kubectl get job import -o jsonpath=\'{.status.conditions[?(@.type=="Failed")].reason}\'',
      ].join('\n'),
      takeaway: 'Read the reason from Job status and look at the related pods before deleting the evidence.',
    },
    checks: [
      {
        id: 'cka-2-4-failure-q1',
        prompt: 'The import reached its active deadline while retries remained. Which reason should you expect?',
        options: [
          { id: 'a', label: 'DeadlineExceeded', correct: true, explanation: 'The active deadline stops further attempts even with retries remaining.' },
          { id: 'b', label: 'BackoffLimitExceeded', correct: false, explanation: 'That reason applies when counted failures or restarts use the retry budget.' },
        ],
      },
    ],
    parentAnchor: 'failure-handling-deadlines-and-debugging-evidence',
    parentSectionTitle: FAILURE_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [JOBS],
  },
  {
    id: 'cka-2-4-scheduling',
    number: 4,
    title: 'Decide what to do when a run overlaps',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A CronJob starts Jobs on a schedule interpreted in spec.timeZone, or in the local time zone of the controller manager if you omit the field. If a scheduled start occurs while a previous Job is active, Allow lets both run, Forbid skips the start, and Replace deletes the older Job and starts a new one. With Forbid the controller can still catch up to the latest eligible missed time. The startingDeadlineSeconds field limits how late that start can be. Give the Job its own active deadline if you also need to bound execution time.',
    workedExample: {
      title: 'A daily run with a ten-minute start window',
      language: 'yaml',
      code: ['spec:', '  schedule: "0 2 * * *"', '  timeZone: Etc/UTC', '  concurrencyPolicy: Forbid', '  startingDeadlineSeconds: 600'].join('\n'),
      takeaway: 'The controller skips an overlapping start and discards a start that is more than ten minutes late.',
    },
    checks: [
      {
        id: 'cka-2-4-scheduling-q1',
        prompt: 'The last backup is still running at 02:00 and interrupting it would lose progress. Which policy fits?',
        options: [
          { id: 'a', label: 'Replace', correct: false, explanation: 'Replace deletes the active Job to start the newest run.' },
          { id: 'b', label: 'Forbid', correct: true, explanation: 'Forbid lets the active Job continue and skips the overlapping scheduled start.' },
        ],
      },
    ],
    parentAnchor: 'cronjobs-scheduling-jobs-without-hiding-the-job',
    parentSectionTitle: CRONJOB_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CRONJOBS],
  },
  {
    id: 'cka-2-4-manual',
    number: 5,
    title: 'Rerun the CronJob template and check ownership',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'To rerun a report immediately, choose a fresh Job name and use kubectl create job with --from=cronjob/<name>. kubectl copies the Job template and puts a controller owner reference on the new Job. The CronJob schedule and last scheduled time stay as they were. A manual trigger can run while the schedule is suspended, so check for active work before doing it. Inspect the new Job and its pods to learn what happened. When retaining evidence, remember that deleting the parent CronJob can remove the manual Job it owns.',
    workedExample: {
      title: 'Start a rerun and read its owner',
      language: 'bash',
      code: [
        'kubectl create job backup-manual --from=cronjob/backup',
        "kubectl get job backup-manual -o jsonpath='{.metadata.ownerReferences[0].name}'",
      ].join('\n'),
      takeaway: 'Expect backup as the owner. Match its UID too when you need to distinguish CronJobs that reused a name.',
    },
    checks: [
      {
        id: 'cka-2-4-manual-q1',
        prompt: 'Can you trigger a Job from a suspended CronJob template?',
        options: [
          { id: 'a', label: 'Yes, with a manual Job', correct: true, explanation: 'Suspension stops scheduled starts. kubectl can still create a Job using the template.' },
          { id: 'b', label: 'Only after resuming the schedule', correct: false, explanation: 'Resuming enables future scheduled starts and is unnecessary for a manual Job.' },
        ],
      },
    ],
    parentAnchor: 'cronjobs-scheduling-jobs-without-hiding-the-job',
    parentSectionTitle: CRONJOB_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CRONJOBS, CREATE_JOB],
  },
];

export const CKA_MODULE_2_4_PACK: DailyPack = {
  id: 'cka-module-2.4',
  title: 'CKA Jobs and CronJobs',
  subtitle: 'Five short lessons on Job completion, indexed workers, failure, scheduled overlap, and manual reruns.',
  parentModulePath: '/k8s/cka/part2-workloads-scheduling/module-2.4-jobs-cronjobs/',
  parentModuleTitle: 'Module 2.4: Jobs & CronJobs',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
