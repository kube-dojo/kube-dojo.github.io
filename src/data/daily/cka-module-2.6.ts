import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'cka-2.6-scheduling';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-2.6-scheduling';

const ASSIGNING_PODS = {
  title: 'Kubernetes Docs: Assigning Pods to Nodes',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/',
};
const TAINTS = {
  title: 'Kubernetes Docs: Taints and Tolerations',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
};
const SPREAD = {
  title: 'Kubernetes Docs: Pod Topology Spread Constraints',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/',
};
const SCHEDULER = {
  title: 'Kubernetes Docs: Kubernetes Scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};
const LIFECYCLE = {
  title: 'Kubernetes Docs: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-2-6-node-selector',
    number: 1,
    title: 'Match Labels on One Node',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'A node selector is an AND across its key-value pairs. Check whether a single node has every required label, then read the Pod’s node assignment to verify where it landed.',
    workedExample: {
      title: 'Require Linux and SSD',
      language: 'yaml',
      code: 'nodeSelector:\n  kubernetes.io/os: linux\n  disk: ssd',
      takeaway:
        'A Linux node without the disk label and an SSD node running Windows both fail this selector.',
    },
    checks: [
      {
        id: 'cka-2-6-node-selector-q1',
        prompt: 'The cluster has Linux nodes and SSD nodes, but no node has both labels. What happens?',
        options: [
          { id: 'a', label: 'The Pod cannot be placed.', correct: true, explanation: 'One node must satisfy both entries.' },
          { id: 'b', label: 'Any Linux or SSD node can run it.', correct: false, explanation: 'The selector combines keys with AND.' },
        ],
      },
      {
        id: 'cka-2-6-node-selector-q2',
        prompt: 'The manifest requires disk=ssd, but the intended node has disks=ssd. What do you verify before changing the manifest?',
        options: [
          { id: 'a', label: 'The exact keys the node pool is supposed to carry.', correct: true, explanation: 'A typo in either object can leave the workload without an eligible node.' },
          { id: 'b', label: 'The selector is only a preference.', correct: false, explanation: 'A node selector is a hard placement constraint.' },
        ],
      },
    ],
    parentAnchor: 'node-labels-nodeselector-and-the-smallest-useful-constraint',
    parentSectionTitle: 'Node Labels, nodeSelector, and the Smallest Useful Constraint',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ASSIGNING_PODS],
  },
  {
    id: 'cka-2-6-node-affinity',
    number: 2,
    title: 'Filter Before Scoring',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Required node affinity filters candidates. Preferred node affinity influences the score of candidates that pass the filters. An In expression lets a required rule accept more than one value for one label.',
    workedExample: {
      title: 'Choose between an HDD and an NVMe worker',
      language: 'text',
      code: 'Required: disk In [ssd, nvme]\nPreferred: zone In [west]\nA: disk=hdd, zone=west\nB: disk=nvme, zone=east',
      takeaway: 'A fails the required rule. B can run the Pod even though it misses the preference.',
    },
    checks: [
      {
        id: 'cka-2-6-node-affinity-q1',
        prompt: 'Would a preference weight of 100 make A eligible?',
        options: [
          { id: 'a', label: 'Yes, the maximum weight overrides the disk rule.', correct: false, explanation: 'The scheduler filters A out before scoring.' },
          { id: 'b', label: 'No, A still fails required node affinity.', correct: true, explanation: 'The weight applies to candidates that already pass the filters.' },
        ],
      },
      {
        id: 'cka-2-6-node-affinity-q2',
        prompt: 'A Pod bound to B. The disk label is later removed. Will node affinity evict the Pod?',
        options: [
          { id: 'a', label: 'Yes, the required term remains enforced as an eviction rule.', correct: false, explanation: 'IgnoredDuringExecution leaves the binding in place after a label change.' },
          { id: 'b', label: 'No, the change affects future placement.', correct: true, explanation: 'A new Pod must pass the filter against the current labels.' },
        ],
      },
    ],
    parentAnchor: 'node-affinity-required-rules-preferred-rules-and-operators',
    parentSectionTitle: 'Node Affinity: Required Rules, Preferred Rules, and Operators',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ASSIGNING_PODS, SCHEDULER],
  },
  {
    id: 'cka-2-6-pod-anti-affinity',
    number: 3,
    title: 'Pick the Separation Domain',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Pod anti-affinity selects other Pods by label and compares their topology domains. With required hostname anti-affinity and a selector for peers, each eligible host can take one matching replica.',
    workedExample: {
      title: 'Two occupied hosts',
      language: 'text',
      code: 'Required anti-affinity: app=web by kubernetes.io/hostname\nA: web replica\nB: web replica\nIncoming Pod: app=web',
      takeaway: 'A third matching replica stays unbound because both eligible hosts already have a match.',
    },
    checks: [
      {
        id: 'cka-2-6-pod-anti-affinity-q1',
        prompt: 'Which rule fits a hard requirement to keep matching replicas on separate hosts?',
        options: [
          { id: 'a', label: 'Required pod anti-affinity with the hostname key.', correct: true, explanation: 'An occupied hostname domain fails the required rule.' },
          { id: 'b', label: 'Preferred pod anti-affinity with the hostname key.', correct: false, explanation: 'A preference can influence a score while leaving an occupied host eligible.' },
        ],
      },
      {
        id: 'cka-2-6-pod-anti-affinity-q2',
        prompt: 'You need to keep cache clients near cache Pods when possible. The cache sometimes scales to zero. Which policy leaves clients schedulable then?',
        options: [
          { id: 'a', label: 'Preferred pod affinity.', correct: true, explanation: 'The scheduler can place the client without a peer in the domain.' },
          { id: 'b', label: 'Required pod affinity.', correct: false, explanation: 'A client that does not match the cache selector needs an existing matching peer.' },
        ],
      },
    ],
    parentAnchor: 'pod-affinity-and-anti-affinity-placing-workloads-relative-to-other-pods',
    parentSectionTitle: 'Pod Affinity and Anti-Affinity: Placing Workloads Relative to Other Pods',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ASSIGNING_PODS],
  },
  {
    id: 'cka-2-6-taint-permission',
    number: 4,
    title: 'Reserve a Node Pool',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A NoSchedule taint bars Pods that lack a matching toleration. An approved Pod can still land on an untainted node. Use a required selector when it must run in the reserved pool.',
    workedExample: {
      title: 'Taint and label the storage pool',
      language: 'text',
      code: 'Node label: pool=storage\nNode taint: dedicated=storage:NoSchedule\nPod: tolerate the taint and select pool=storage',
      takeaway: 'The toleration admits the storage Pod to the pool. The selector excludes general-purpose nodes.',
    },
    checks: [
      {
        id: 'cka-2-6-taint-permission-q1',
        prompt: 'Which effect blocks new placements by Pods without a matching toleration while leaving existing Pods in place?',
        options: [
          { id: 'a', label: 'NoExecute', correct: false, explanation: 'NoExecute can evict Pods that are already bound.' },
          { id: 'b', label: 'NoSchedule', correct: true, explanation: 'NoSchedule affects new scheduler placements.' },
        ],
      },
      {
        id: 'cka-2-6-taint-permission-q2',
        prompt: 'The storage node also has an untolerated NoSchedule taint for maintenance. Can the storage Pod use that node?',
        options: [
          { id: 'a', label: 'Yes, because it tolerates the storage reservation.', correct: false, explanation: 'The additional untolerated taint still blocks placement.' },
          { id: 'b', label: 'No, the maintenance taint also needs consideration.', correct: true, explanation: 'Keep the Pod out if maintenance is supposed to block new work.' },
        ],
      },
    ],
    parentAnchor: 'taints-and-tolerations-repulsion-permission-and-eviction',
    parentSectionTitle: 'Taints and Tolerations: Repulsion, Permission, and Eviction',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [TAINTS, ASSIGNING_PODS],
  },
  {
    id: 'cka-2-6-spread-skew',
    number: 5,
    title: 'Calculate Projected Skew',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'For DoNotSchedule, compare the candidate domain’s count after placement with the current global minimum. If the number of eligible domains falls below minDomains, use zero as the minimum.',
    workedExample: {
      title: 'Two zones, three existing replicas',
      language: 'text',
      code: 'maxSkew: 1\nA: 2 replicas, projected skew 3 - 1 = 2\nB: 1 replica, projected skew 2 - 1 = 1',
      takeaway: 'The spread check permits zone B. Other filters must still pass.',
    },
    checks: [
      {
        id: 'cka-2-6-spread-skew-q1',
        prompt: 'What changes if minDomains is set to three and only those two zones are eligible?',
        options: [
          { id: 'a', label: 'Neither zone passes the spread check.', correct: true, explanation: 'The minimum is zero, so both projected counts exceed the permitted skew.' },
          { id: 'b', label: 'B still passes because its current count is one.', correct: false, explanation: 'Use the projected count after placement and a minimum of zero.' },
        ],
      },
      {
        id: 'cka-2-6-spread-skew-q2',
        prompt: 'You want the scheduler to prefer balanced replicas even when a zone has no room for another. Which action fits?',
        options: [
          { id: 'a', label: 'ScheduleAnyway', correct: true, explanation: 'The spread rule influences scoring without blocking placement.' },
          { id: 'b', label: 'DoNotSchedule', correct: false, explanation: 'A hard skew limit can reject all nodes that have spare capacity.' },
        ],
      },
    ],
    parentAnchor: 'topology-spread-constraints-even-distribution-without-one-per-domain-rigidity',
    parentSectionTitle: 'Topology Spread Constraints: Even Distribution Without One-Per-Domain Rigidity',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SPREAD],
  },
  {
    id: 'cka-2-6-pending-diagnosis',
    number: 6,
    title: 'Read the Scheduling Condition',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Pending can describe a Pod waiting for scheduling or one waiting for containers to be prepared after scheduling. Check the node assignment and PodScheduled condition, then use events to choose the next object to inspect.',
    workedExample: {
      title: 'Find the named node and events',
      language: 'bash',
      code: 'kubectl get pod web -o wide\nkubectl describe pod web',
      takeaway:
        'If the Pod is unbound and the event mentions an untolerated taint, compare node taints with Pod tolerations.',
    },
    checks: [
      {
        id: 'cka-2-6-pending-diagnosis-q1',
        prompt: 'A Pending Pod has a node assignment and an image-pull error. Which evidence should you inspect next?',
        options: [
          { id: 'a', label: 'The nodes that failed the scheduler’s filters.', correct: false, explanation: 'The Pod already has a node assignment.' },
          { id: 'b', label: 'The image reference and kubelet events.', correct: true, explanation: 'Container preparation on the assigned node is where the error appeared.' },
        ],
      },
      {
        id: 'cka-2-6-pending-diagnosis-q2',
        prompt: 'The PodScheduled reason is Unschedulable and the event reports insufficient CPU. The nodes look idle. What do you check?',
        options: [
          { id: 'a', label: 'CPU requests against node allocatable CPU.', correct: true, explanation: 'The scheduler considers requested capacity, including requests of Pods already assigned there.' },
          { id: 'b', label: 'CPU utilization alone.', correct: false, explanation: 'Low utilization cannot show that the incoming request fits.' },
        ],
      },
    ],
    parentAnchor: 'scheduling-decision-flow-and-troubleshooting-pending-pods',
    parentSectionTitle: 'Scheduling Decision Flow and Troubleshooting Pending Pods',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SCHEDULER, LIFECYCLE, TAINTS],
  },
];

export const CKA_MODULE_2_6_PACK: DailyPack = {
  id: 'cka-module-2.6',
  title: 'CKA Scheduling',
  subtitle: 'Six 3–5 minute units on selectors, affinity, taints, topology spread and Pending Pods.',
  parentModulePath: '/k8s/cka/part2-workloads-scheduling/module-2.6-scheduling/',
  parentModuleTitle: 'Module 2.6: Scheduling',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
