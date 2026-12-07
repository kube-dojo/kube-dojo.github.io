/**
 * Daily Dojo pack for CKA Module 2.6 (Scheduling), written to docs/daily-dojo/pack-spec.md
 * (#2278, #4143). The accepted lesson's inline Daily Dojo line states 6 units, so this pack keeps 6 (rule G6).
 * Unit ids are new: no unit id of the withdrawn pack is reused. Every idea, example, correct option and
 * explanation rests on SUPPORTED claims of the accepted CKA 2.6 claim set; the unit-to-claim map travels
 * with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/k8s/cka/part2-workloads-scheduling/module-2.6-scheduling/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_SELECTOR = {
  anchor: 'node-labels-nodeselector-and-the-smallest-useful-constraint',
  title: 'Node Labels, nodeSelector, and the Smallest Useful Constraint',
};
const SECTION_NODE_AFFINITY = {
  anchor: 'node-affinity-required-rules-preferred-rules-and-operators',
  title: 'Node Affinity: Required Rules, Preferred Rules, and Operators',
};
const SECTION_POD_AFFINITY = {
  anchor: 'pod-affinity-and-anti-affinity-placing-workloads-relative-to-other-pods',
  title: 'Pod Affinity and Anti-Affinity: Placing Workloads Relative to Other Pods',
};
const SECTION_TAINTS = {
  anchor: 'taints-and-tolerations-repulsion-permission-and-eviction',
  title: 'Taints and Tolerations: Repulsion, Permission, and Eviction',
};
const SECTION_SPREAD = {
  anchor: 'topology-spread-constraints-even-distribution-without-one-per-domain-rigidity',
  title: 'Topology Spread Constraints: Even Distribution Without One-Per-Domain Rigidity',
};
const SECTION_PENDING = {
  anchor: 'scheduling-decision-flow-and-troubleshooting-pending-pods',
  title: 'Scheduling Decision Flow and Troubleshooting Pending Pods',
};

const ASSIGNING_PODS = {
  title: 'Kubernetes documentation: Assigning Pods to Nodes',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/',
};
const WELL_KNOWN_LABELS = {
  title: 'Kubernetes documentation: Well-Known Labels, Annotations and Taints',
  url: 'https://kubernetes.io/docs/reference/labels-annotations-taints/',
};
const KUBECTL_GET = {
  title: 'Kubernetes documentation: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const TAINTS = {
  title: 'Kubernetes documentation: Taints and Tolerations',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
};
const SPREAD = {
  title: 'Kubernetes documentation: Pod Topology Spread Constraints',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/',
};
const SCHEDULER = {
  title: 'Kubernetes documentation: Kubernetes Scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const KUBECTL_DESCRIBE = {
  title: 'Kubernetes documentation: kubectl describe',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/',
};
const RESOURCES = {
  title: 'Kubernetes documentation: Resource Management for Pods and Containers',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const SCHEDULING_READINESS = {
  title: 'Kubernetes documentation: Pod Scheduling Readiness',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/pod-scheduling-readiness/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-2-6-r2-selector-same-node',
    number: 1,
    title: 'Every Selector Label Must Match One Node',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When a Pod needs one exact thing from a node, such as an SSD or a pool your team maintains, `nodeSelector` is the smallest rule that does the job. Its catch is easy to miss: every key-value pair in the selector must match labels on the same node. A Pod that selects `disk: ssd` and `pool: storage` needs one node carrying both labels. One node with each label is not enough, and if no node carries both, the scheduler cannot place the Pod. So read the labels before you write the manifest, with `kubectl get nodes --show-labels`, and compare the selector with one node’s labels at a time. Do not assume a label is present just because it is common: a topology label such as `topology.kubernetes.io/zone` may be absent.',
    workedExample: {
      title: 'Two nodes, each matching half',
      language: 'text',
      code:
        'Pod nodeSelector:  disk=ssd, pool=storage\n' +
        'worker-1 labels:   disk=ssd\n' +
        'worker-2 labels:   pool=storage\n' +
        'Result: no node carries both labels -> the Pod cannot be placed',
      takeaway:
        'Each worker matches one pair, but the selector needs every pair on the same node, so neither worker is eligible.',
    },
    checks: [
      {
        id: 'cka-2-6-r2-selector-same-node-q1',
        prompt:
          'A Pod selects `disk: ssd` and `pool: storage`. worker-1 has `disk=ssd`, worker-2 has `pool=storage`, and worker-3 has both labels. Nothing else limits placement. Which nodes can run the Pod?',
        options: [
          {
            id: 'a',
            label: 'worker-1 or worker-2, since each matches one of the pairs.',
            correct: false,
            explanation:
              'One matching pair does not make a node eligible. `nodeSelector` requires every key-value pair to match labels on the same node, so worker-1 and worker-2 both fail.',
          },
          {
            id: 'b',
            label: 'Each of the three, with worker-3 scored highest for matching more.',
            correct: false,
            explanation:
              'A selector is a requirement, not a preference that ranks nodes by how many labels they match. A node either carries every pair or it is not a candidate.',
          },
          {
            id: 'c',
            label: 'worker-3, the one node that carries both of the labels.',
            correct: true,
            explanation:
              'Both pairs must match on the selected node. worker-3 is the one node with `disk=ssd` and `pool=storage` together, so it is the one place the Pod can go.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SELECTOR.anchor,
    parentSectionTitle: SECTION_SELECTOR.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ASSIGNING_PODS, KUBECTL_GET, WELL_KNOWN_LABELS],
  },
  {
    id: 'cka-2-6-r2-required-or-preferred',
    number: 2,
    title: 'A Preference Is Not a Requirement',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A storage Pod that accepts SSD or NVMe disks, but never HDD, needs a rule that lists alternatives. Node affinity does that, and its two forms do different jobs. A required term (`requiredDuringSchedulingIgnoredDuringExecution`) decides which nodes are eligible: use the key `disk` with `operator: In` and the values `ssd` and `nvme`. A preferred term only adds a weight from 1 to 100 to matching nodes. It leaves other disk classes eligible, and other scoring can outweigh it. Know how required terms combine, too: separate `nodeSelectorTerms` are ORed, while the expressions inside one term are ANDed. The `IgnoredDuringExecution` suffix means a later label change does not evict a running Pod through node affinity.',
    workedExample: {
      title: 'Accept SSD or NVMe',
      language: 'yaml',
      code:
        'affinity:\n' +
        '  nodeAffinity:\n' +
        '    requiredDuringSchedulingIgnoredDuringExecution:\n' +
        '      nodeSelectorTerms:\n' +
        '      - matchExpressions:\n' +
        '        - key: disk\n' +
        '          operator: In\n' +
        '          values: [ssd, nvme]',
      takeaway:
        'One required expression with `In` and two values accepts SSD or NVMe nodes. A node labeled `disk=hdd` fails the term and is not a candidate.',
    },
    checks: [
      {
        id: 'cka-2-6-r2-required-or-preferred-q1',
        prompt:
          'A storage Pod must run on SSD or NVMe nodes. Its preferred term lists both disk values with weight 50, and the Pod landed on an HDD node. What should you change?',
        options: [
          {
            id: 'a',
            label: 'Raise the preferred term’s weight to 100 so HDD nodes lose.',
            correct: false,
            explanation:
              'A preferred term only adds score, and other scoring plugins can outweigh it, so a higher weight still leaves HDD nodes eligible. A hard condition needs a required term.',
          },
          {
            id: 'b',
            label: 'Use one required expression: `disk`, `In`, `ssd` and `nvme`.',
            correct: true,
            explanation:
              'A required term with `operator: In` and both values under the same key makes SSD or NVMe a condition of placement, so HDD nodes are filtered out.',
          },
          {
            id: 'c',
            label: 'Use one required term with an ssd and an nvme expression.',
            correct: false,
            explanation:
              'Expressions inside one term are ANDed, so a node would need `disk` to equal both values at once and no node would pass. Alternatives belong in one `In` list or in separate terms.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_NODE_AFFINITY.anchor,
    parentSectionTitle: SECTION_NODE_AFFINITY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ASSIGNING_PODS],
  },
  {
    id: 'cka-2-6-r2-anti-affinity-cost',
    number: 3,
    title: 'Strict Anti-Affinity Can Leave a Replica Waiting',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want your web replicas on different hosts, and you are deciding how strict that rule should be. Pod anti-affinity expresses it by comparing the new Pod with other Pods selected by a label query. The `topologyKey` decides what counts as the same place: nodes with the same value of that label form one topology domain. `kubernetes.io/hostname` gives one domain per host when each node has a distinct value, and `topology.kubernetes.io/zone` groups nodes by zone. A required anti-affinity term is strict: the new `app=web` Pod cannot share a hostname domain with another `app=web` Pod in its namespace. That strictness has a cost. With three replicas and two eligible workers, the third stays unbound once each worker runs one. If balance is enough, a topology spread constraint can allow two on one worker and one on the other.',
    workedExample: {
      title: 'The third replica has nowhere to go',
      language: 'text',
      code:
        'Rule: required anti-affinity on app=web, topologyKey kubernetes.io/hostname\n' +
        'worker-1  runs web-1\n' +
        'worker-2  runs web-2\n' +
        'web-3     every eligible hostname has an app=web Pod -> stays unbound',
      takeaway:
        'Each host is its own domain, and both already hold a matching Pod, so the required rule leaves the third replica without an eligible node.',
    },
    checks: [
      {
        id: 'cka-2-6-r2-anti-affinity-cost-q1',
        prompt:
          'Your api Pods use required anti-affinity on `app=api` with `topologyKey: topology.kubernetes.io/zone`. Six eligible workers sit in two zones, each zone runs one replica, and you scale to three. What happens to the third replica?',
        options: [
          {
            id: 'a',
            label: 'It stays unbound, as each zone already runs an `app=api` Pod.',
            correct: true,
            explanation:
              'With the zone key, each zone is one domain. A required anti-affinity term keeps the new Pod out of any domain that already has a matching Pod, and both zones do, so the third replica cannot be placed.',
          },
          {
            id: 'b',
            label: 'It goes to the less busy zone, since the rule just lowers a score.',
            correct: false,
            explanation:
              'That describes a preferred term, which influences scores. A required term is a hard condition, so it does not give way when every zone already has a matching Pod.',
          },
          {
            id: 'c',
            label: 'It goes to one of the four workers that run no replica.',
            correct: false,
            explanation:
              'That reasoning fits a hostname key, where each node is its own domain. With the zone key, all workers in a zone form one domain, so an idle worker in an occupied zone is still excluded.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_POD_AFFINITY.anchor,
    parentSectionTitle: SECTION_POD_AFFINITY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ASSIGNING_PODS, SPREAD],
  },
  {
    id: 'cka-2-6-r2-reserve-a-pool',
    number: 4,
    title: 'A Toleration Permits, It Does Not Attract',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want a pool of nodes reserved for one kind of workload. That takes two pieces, and the second is easy to forget. A taint on a node repels Pods that lack a matching toleration. A toleration lets a Pod pass that taint check and leaves every other placement check in force, so a toleration alone still allows the Pod onto untainted nodes. To reserve a pool, taint its nodes, label them, and give the intended Pods both the toleration and a required selection rule for the label. Choose the taint effect by what should happen to Pods already there: `NoSchedule` keeps new Pods off and leaves existing Pods bound, `PreferNoSchedule` only makes the scheduler prefer to avoid the node, and `NoExecute` also evicts existing Pods that do not tolerate it.',
    workedExample: {
      title: 'Permission plus a requirement',
      language: 'yaml',
      code:
        'nodeSelector:\n' +
        '  accelerator: nvidia\n' +
        'tolerations:\n' +
        '- key: dedicated\n' +
        '  operator: Equal\n' +
        '  value: gpu\n' +
        '  effect: NoSchedule',
      takeaway:
        'The toleration permits placement on nodes tainted `dedicated=gpu:NoSchedule`, and the selector requires the `accelerator=nvidia` label, which makes the labeled pool mandatory.',
    },
    checks: [
      {
        id: 'cka-2-6-r2-reserve-a-pool-q1',
        prompt:
          'You taint storage-1 with `dedicated=storage:NoSchedule` and give the database Pod a matching toleration. The Pod lands on an untainted web worker. What is missing?',
        options: [
          {
            id: 'a',
            label: 'The `NoExecute` effect, which would push the Pod to storage-1.',
            correct: false,
            explanation:
              '`NoExecute` also evicts existing Pods that do not tolerate the taint; it does not draw any Pod toward the node. A toleration alone still allows untainted nodes.',
          },
          {
            id: 'b',
            label: 'A toleration with `operator: Exists` so the value matches too.',
            correct: false,
            explanation:
              'The toleration already matches: `Equal`, the default, compares the key and the value. `Exists` only skips the value comparison and still leaves untainted nodes open.',
          },
          {
            id: 'c',
            label: 'A required selection rule for a label that storage-1 carries.',
            correct: true,
            explanation:
              'A toleration alone still allows untainted nodes. Labeling the pool and requiring that label is what makes the reserved node mandatory for this Pod.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_TAINTS.anchor,
    parentSectionTitle: SECTION_TAINTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [TAINTS, ASSIGNING_PODS],
  },
  {
    id: 'cka-2-6-r2-skew-after-placement',
    number: 5,
    title: 'Spread Counts the Zone After the New Pod',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'When replicas should be balanced across zones, but strict one-per-zone placement is too rigid, use a topology spread constraint. It counts matching Pods in each eligible topology domain, and `topologyKey` names the node label whose values define those domains. Make its `labelSelector` match the Pod template’s own labels so replicas count themselves. With `whenUnsatisfiable: DoNotSchedule`, the scheduler compares the target domain’s count after placement with the global minimum, and `maxSkew` caps that difference. The word to remember is after: placing the Pod raises the target’s count by one before the comparison. With `ScheduleAnyway`, spread only adds a score that favors placements reducing skew, so a rollout can still progress when a domain is full; check the actual distribution afterwards.',
    workedExample: {
      title: 'Two zones, maxSkew 1, DoNotSchedule',
      language: 'text',
      code:
        'zone-a: 2 web Pods    zone-b: 1 web Pod    minimum: 1\n' +
        'new Pod in zone-a -> 3 - 1 = skew 2 -> rejected\n' +
        'new Pod in zone-b -> 2 - 1 = skew 1 -> allowed',
      takeaway:
        'Each zone is judged by its count after placement, so zone-b keeps the skew within 1, provided it passes the other filters.',
    },
    checks: [
      {
        id: 'cka-2-6-r2-skew-after-placement-q1',
        prompt:
          'A hard spread rule (`maxSkew: 1`, `DoNotSchedule`) counts web Pods by zone: zone-a has 2, zone-b has 2, zone-c has 1, and every zone passes the other filters. Which zone can take the next web Pod?',
        options: [
          {
            id: 'a',
            label: 'zone-c: after placement it holds 2, one above the minimum of 1.',
            correct: true,
            explanation:
              'In zone-a or zone-b the count after placement would be 3, a skew of 2 against the minimum of 1. In zone-c it would be 2, a skew of 1, which `maxSkew: 1` allows.',
          },
          {
            id: 'b',
            label: 'zone-a or zone-b, since each is within one of today’s minimum.',
            correct: false,
            explanation:
              'The check uses the count after placement, not the current count. Adding a Pod to zone-a or zone-b makes it 3, two above the minimum, which exceeds the allowed skew.',
          },
          {
            id: 'c',
            label: 'No zone, since a new Pod anywhere pushes the skew above 1.',
            correct: false,
            explanation:
              'Placing the Pod in the smallest zone keeps the skew at 1. A hard spread rule rejects only the targets that would exceed `maxSkew`, and zone-c does not.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SPREAD.anchor,
    parentSectionTitle: SECTION_SPREAD.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SPREAD],
  },
  {
    id: 'cka-2-6-r2-pending-diagnosis',
    number: 6,
    title: 'Check the Node Name Before Blaming the Scheduler',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A Pod sits in Pending, and a teammate wants to change its placement rules right away. A Pending Pod is not automatically a scheduling problem, and treating it as one leads to the wrong fix. Start by checking whether `.spec.nodeName` is set. If it is, the Pod is already bound and can be Pending while the kubelet prepares its containers, so investigate that node, for example image pulls or volume mounts. If it is not set, read the Pod’s events with `kubectl describe pod` and compare its requirements with the candidate nodes. The scheduler filters nodes before it scores them, so a node that a preference ranks high must still pass every filter. For a CPU or memory complaint, compare the Pod’s requests with each node’s allocatable resources and existing requests: usage alone cannot show that the requests fit. If the Pod has `.spec.schedulingGates`, find the controller or operator that must clear the gate.',
    workedExample: {
      title: 'Pending, but already bound',
      language: 'text',
      code:
        'Pod api          STATUS: Pending\n' +
        '.spec.nodeName:  worker-2\n' +
        'Next: inspect worker-2’s preparation of the Pod (image pull, volume mount)',
      takeaway:
        'A node name means the Pod is already bound, so the next evidence is on worker-2, not in the Pod’s placement rules.',
    },
    checks: [
      {
        id: 'cka-2-6-r2-pending-diagnosis-q1',
        prompt:
          'A Pod is Pending and `.spec.nodeName` is empty. Its event mentions insufficient CPU, yet a node’s usage graph shows it mostly idle. What do you compare next?',
        options: [
          {
            id: 'a',
            label: 'The idle node’s live CPU usage, which shows room for the Pod.',
            correct: false,
            explanation:
              'The scheduler fits requests, not live usage. A node can look idle while its existing requests already leave too little allocatable CPU for this Pod’s request.',
          },
          {
            id: 'b',
            label: 'The Pod’s CPU request with allocatable CPU and existing requests.',
            correct: true,
            explanation:
              'For a resource complaint, compare the request with each node’s allocatable resources and the requests already placed there. Usage alone cannot show that the request fits.',
          },
          {
            id: 'c',
            label: 'The node’s image pulls and volume mounts, where the Pod waits.',
            correct: false,
            explanation:
              'That is the next step for a bound Pod. With `.spec.nodeName` empty the Pod has no node yet, so the evidence is in the scheduling event and the candidate nodes.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PENDING.anchor,
    parentSectionTitle: SECTION_PENDING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_LIFECYCLE, KUBECTL_DESCRIBE, SCHEDULER, ASSIGNING_PODS, RESOURCES, SCHEDULING_READINESS],
  },
];

export const CKA_MODULE_2_6_PACK: DailyPack = {
  id: 'cka-module-2.6',
  title: 'Scheduling',
  subtitle: 'Pick the right placement rule, reserve a pool, and read a Pending Pod before you change anything.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 2.6: Scheduling',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
