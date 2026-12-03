/**
 * Daily Dojo pack: eight units derived from CKA Module 2.3 (DaemonSets & StatefulSets), renewed for
 * Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_2_3_PARENT_PATH = '/k8s/cka/part2-workloads-scheduling/module-2.3-daemonsets-statefulsets/';
export const CKA_MODULE_2_3_PARENT_TITLE = 'Module 2.3: DaemonSets & StatefulSets';
export const CKA_MODULE_2_3_LAB_ID = 'cka-2.3-daemonsets-statefulsets';
export const CKA_MODULE_2_3_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-2.3-daemonsets-statefulsets';

const SECTION_COVERAGE = 'DaemonSets: Node-Level Coverage as a Contract';
const SECTION_PLACEMENT = 'How the DaemonSet Controller Places Pods';
const SECTION_TOLERATIONS = 'Taints and Tolerations for Node Agents';
const SECTION_DS_UPDATES = 'DaemonSet Rolling Updates';
const SECTION_STS_IDENTITY = 'StatefulSets: Identity, Storage, and Ordered Change';
const SECTION_HEADLESS_DNS = 'Headless Service DNS';
const SECTION_STS_UPDATES = 'Pod Management, Updates and Partitions';
const SECTION_IMMUTABLE = 'What an Update May Change';

const DAEMONSET = {
  title: 'Kubernetes Docs: DaemonSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/',
};
const DAEMONSET_UPDATE = {
  title: 'Kubernetes Docs: Perform a Rolling Update on a DaemonSet',
  url: 'https://kubernetes.io/docs/tasks/manage-daemon/update-daemon-set/',
};
const TAINTS = {
  title: 'Kubernetes Docs: Taints and Tolerations',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
};
const DRAIN = {
  title: 'Kubernetes Docs: Safely Drain a Node',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/',
};
const STATEFULSET = {
  title: 'Kubernetes Docs: StatefulSets',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/',
};
const STATEFULSET_API = {
  title: 'Kubernetes API Reference: StatefulSet',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/apps/stateful-set-v1/',
};
const DNS = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const SERVICE = {
  title: 'Kubernetes Docs: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};

export const CKA_MODULE_2_3_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-2-3-daemonset-coverage',
    number: 1,
    title: 'One Pod per Eligible Node',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A DaemonSet has no replicas field. Its desired pod count is the number of eligible nodes, and the controller keeps one pod on each of them. When a matching node joins, the controller creates a pod there; when a node is removed, its pods go with it. That is why node agents such as log collectors, metrics exporters, CNI node agents and CSI node plugins are DaemonSets: their value comes from where they run. A Deployment with anti-affinity can spread replicas, but it counts pods, not nodes, so a new node may get nothing. When a DaemonSet shows DESIRED lower than the node count, that is not a bug by itself: some nodes are not eligible because of a node selector, node affinity or an untolerated taint. Read desiredNumberScheduled, numberReady and each pod\'s node together.',
    workedExample: {
      title: 'Coverage from object state',
      language: 'bash',
      code: [
        'kubectl get ds node-agent',
        "kubectl get ds node-agent -o jsonpath='{.status.desiredNumberScheduled} {.status.numberReady}{\"\\n\"}'",
        'kubectl get pods -l app=node-agent -o wide',
      ].join('\n'),
      takeaway:
        'DESIRED counts eligible nodes; the NODE column shows which ones actually have a pod.',
    },
    checks: [
      {
        id: 'cka-2-3-daemonset-coverage-q1',
        prompt:
          'A DaemonSet runs on five nodes. A sixth node joins whose labels and taints suit the pod template. What happens?',
        options: [
          {
            id: 'a',
            label: 'Nothing until someone raises the replica count to six.',
            correct: false,
            explanation: 'A DaemonSet has no replica count. Its desired count follows the eligible nodes, so it rises by itself.',
          },
          {
            id: 'b',
            label: 'The controller creates a pod on the new node and DESIRED becomes six.',
            correct: true,
            explanation:
              'Correct. Node coverage is the desired state, so a new eligible node is reconciled like any other gap.',
          },
        ],
      },
    ],
    parentAnchor: 'daemonsets-node-level-coverage-as-a-contract',
    parentSectionTitle: SECTION_COVERAGE,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [DAEMONSET],
  },
  {
    id: 'cka-2-3-daemonset-placement',
    number: 2,
    title: 'Who Picks the Node',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The DaemonSet controller decides eligibility itself. A node is eligible when the template\'s nodeName (if any) names it, its labels satisfy the template\'s nodeSelector and required node affinity, and it has no NoSchedule or NoExecute taint the pod does not tolerate. For each eligible node without a pod, the controller creates a pod whose required node affinity is one matchFields term on metadata.name naming that node, and the default scheduler binds it there; a template that sets nodeName skips the scheduler and goes straight to that node\'s kubelet. Resources do not affect eligibility: without nodeName, a pod that does not fit stays Pending with a FailedScheduling event, and the desired count stays the same. A running pod on a node that gains an untolerated NoSchedule taint keeps running and is counted as misscheduled; only an untolerated NoExecute taint, or a label change that breaks the selector or affinity, makes the controller delete it.',
    workedExample: {
      title: 'Read the pin the controller wrote',
      language: 'bash',
      code: [
        "kubectl get pod <ds-pod> -o jsonpath='{.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchFields[0]}{\"\\n\"}'",
        "kubectl get ds <name> -o jsonpath='{.status.numberMisscheduled}{\"\\n\"}'",
      ].join('\n'),
      takeaway:
        'A missing pod with an unchanged DESIRED is a scheduling problem on that node; a lower DESIRED is an eligibility problem.',
    },
    checks: [
      {
        id: 'cka-2-3-daemonset-placement-q1',
        prompt:
          'A DaemonSet pod on one node stays Pending with "Insufficient memory". What does desiredNumberScheduled do?',
        options: [
          {
            id: 'a',
            label: 'It drops by one, because the node cannot run the pod.',
            correct: false,
            explanation: 'The controller does not check resources when it decides eligibility, so the node still counts.',
          },
          {
            id: 'b',
            label: 'It stays the same; the pod is created and waits for the scheduler.',
            correct: true,
            explanation:
              'Correct. Eligibility comes from name, labels and taints. Resource shortage shows up as a Pending pod, not a lower desired count.',
          },
        ],
      },
    ],
    parentAnchor: 'how-the-daemonset-controller-places-pods',
    parentSectionTitle: SECTION_PLACEMENT,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [DAEMONSET],
  },
  {
    id: 'cka-2-3-daemonset-tolerations',
    number: 3,
    title: 'The Tolerations You Get for Free',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Every pod the DaemonSet controller creates gets tolerations for node.kubernetes.io/not-ready and unreachable with effect NoExecute, so node agents are not evicted when their node has problems, and for disk-pressure, memory-pressure, pid-pressure and unschedulable with effect NoSchedule. Host-network pods also get network-unavailable. The control-plane taint is not in that list: kubeadm taints control plane nodes with node-role.kubernetes.io/control-plane:NoSchedule, so a DaemonSet needs its own toleration to cover them. Add exactly that toleration for agents that must run there; a blanket operator: Exists toleration crosses every isolation boundary. Because of the unschedulable toleration, cordoning a node leaves its DaemonSet pods in place, and kubectl drain refuses with "cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore)". That flag only skips the DaemonSet pods; drain\'s other checks still apply to the rest.',
    workedExample: {
      title: 'Cover the control plane on purpose',
      language: 'yaml',
      code: [
        'spec:',
        '  template:',
        '    spec:',
        '      tolerations:',
        '      - key: node-role.kubernetes.io/control-plane',
        '        operator: Exists',
        '        effect: NoSchedule',
      ].join('\n'),
      takeaway: 'One precise toleration adds the control plane nodes to DESIRED; nothing else changes.',
    },
    checks: [
      {
        id: 'cka-2-3-daemonset-tolerations-q1',
        prompt: 'You cordon a worker that runs a DaemonSet pod. What happens to that pod?',
        options: [
          {
            id: 'a',
            label: 'It keeps running, and the node stays eligible.',
            correct: true,
            explanation:
              'Correct. DaemonSet pods tolerate node.kubernetes.io/unschedulable:NoSchedule, so a cordon does not remove or block them.',
          },
          {
            id: 'b',
            label: 'The controller deletes it because the node is unschedulable.',
            correct: false,
            explanation: 'The controller adds the unschedulable toleration precisely so that node agents survive a cordon.',
          },
        ],
      },
    ],
    parentAnchor: 'taints-and-tolerations-for-node-agents',
    parentSectionTitle: SECTION_TOLERATIONS,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [DAEMONSET, TAINTS, DRAIN],
  },
  {
    id: 'cka-2-3-daemonset-updates',
    number: 4,
    title: 'DaemonSet Rolling Updates',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A DaemonSet without an updateStrategy gets type RollingUpdate with maxUnavailable 1 and maxSurge 0. Any template change, even only a new toleration, makes the controller replace pods node by node: delete the old pod, wait for the new one to become available, move on. maxSurge, allowed only when maxUnavailable is 0, starts the new pod first and deletes the healthy old pod only after the new one is available, on up to maxSurge nodes at a time; an old pod that is already unavailable is replaced at once. minReadySeconds (default 0) makes a new pod count as available only after it has been ready that long. OnDelete records the new template but replaces a pod only when you delete it. kubectl rollout status ds/<name> waits until updatedNumberScheduled and numberAvailable both reach desiredNumberScheduled and then prints that the daemon set successfully rolled out.',
    workedExample: {
      title: 'Read the defaults and watch a rollout',
      language: 'bash',
      code: [
        "kubectl get ds fluentd -o jsonpath='{.spec.updateStrategy.type} {.spec.updateStrategy.rollingUpdate.maxUnavailable} {.spec.updateStrategy.rollingUpdate.maxSurge}{\"\\n\"}'",
        'kubectl rollout status ds/fluentd --timeout=180s',
      ].join('\n'),
      takeaway: 'RollingUpdate 1 0 is the default: one node down at a time, no overlap.',
    },
    checks: [
      {
        id: 'cka-2-3-daemonset-updates-q1',
        prompt:
          'An update must not stop a healthy agent before its replacement is available. Which strategy fits?',
        options: [
          {
            id: 'a',
            label: 'RollingUpdate with maxSurge 1 and maxUnavailable 0.',
            correct: true,
            explanation:
              'Correct. Surge waits for the new pod to become available before it deletes a healthy old one, at the cost of two copies for a while.',
          },
          {
            id: 'b',
            label: 'The default RollingUpdate with maxUnavailable 1.',
            correct: false,
            explanation: 'The default deletes the old pod first, so the agent on that node is stopped before its replacement runs.',
          },
        ],
      },
    ],
    parentAnchor: 'daemonset-rolling-updates',
    parentSectionTitle: SECTION_DS_UPDATES,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [DAEMONSET_UPDATE],
  },
  {
    id: 'cka-2-3-statefulset-identity',
    number: 5,
    title: 'Stable Names, Labels and Claims',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A StatefulSet gives each pod an ordinal name, web-0, web-1, web-2 (or starting at .spec.ordinals.start), and labels it with statefulset.kubernetes.io/pod-name and apps.kubernetes.io/pod-index. Each volumeClaimTemplate produces one claim per ordinal named <template>-<statefulset>-<ordinal>, so template data on set web gives data-web-1 for web-1. Delete web-1 and the controller creates a new web-1, a new object with a new UID, that mounts data-web-1 again, with whatever was written there. persistentVolumeClaimRetentionPolicy decides what happens to claims when the set is deleted (whenDeleted) or scaled down (whenScaled); both default to Retain, and neither deletes a claim when a pod is merely replaced. A volume that lives on one node, such as kind\'s local-path volumes, also pins the replacement to that node.',
    workedExample: {
      title: 'Same member, new pod',
      language: 'bash',
      code: [
        "kubectl get pod web-1 -o jsonpath='{.metadata.uid}{\"\\n\"}'",
        'kubectl delete pod web-1',
        'kubectl wait pod/web-1 --for=create --for=condition=Ready --timeout=180s',
        "kubectl get pod web-1 -o jsonpath='{.metadata.uid} {.spec.volumes[?(@.name==\"data\")].persistentVolumeClaim.claimName}{\"\\n\"}'",
      ].join('\n'),
      takeaway: 'A new UID with the old name and the old claim is the StatefulSet promise.',
    },
    checks: [
      {
        id: 'cka-2-3-statefulset-identity-q1',
        prompt: 'You delete the StatefulSet web, which has default settings. What happens to data-web-0?',
        options: [
          {
            id: 'a',
            label: 'It is deleted with the pods.',
            correct: false,
            explanation: 'whenDeleted defaults to Retain, so claims outlive the StatefulSet unless you set Delete.',
          },
          {
            id: 'b',
            label: 'It stays, bound to its volume, until you delete it.',
            correct: true,
            explanation:
              'Correct. Retention is the safe default; delete claims deliberately once the data is no longer needed.',
          },
        ],
      },
    ],
    parentAnchor: 'statefulsets-identity-storage-and-ordered-change',
    parentSectionTitle: SECTION_STS_IDENTITY,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [STATEFULSET],
  },
  {
    id: 'cka-2-3-headless-dns',
    number: 6,
    title: 'Per-Pod DNS Through the Governing Service',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The StatefulSet controller sets each pod\'s hostname to the pod name and its subdomain to .spec.serviceName. With a headless Service of that name (clusterIP: None) in the same namespace, DNS publishes web-0.nginx.<namespace>.svc.cluster.local, and the Service name itself returns the IPs of all ready pods instead of one virtual IP. You create that Service yourself; the controller does not. Records exist only for ready pods unless the Service sets publishNotReadyAddresses: true, which peer-discovery systems use so members can find each other before they report ready. When a per-pod name does not resolve, check the objects before CoreDNS: is the Service headless, does its selector match the pod labels, does serviceName equal the Service name, is the pod ready, and are you querying the right namespace?',
    workedExample: {
      title: 'Resolve one member from a probe pod',
      language: 'bash',
      code: [
        'kubectl run dns-probe --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --restart=Never',
        'kubectl wait pod/dns-probe --for=condition=Ready --timeout=180s',
        'kubectl exec dns-probe -- dig +short web-0.nginx.default.svc.cluster.local',
        'kubectl exec dns-probe -- dig +short nginx.default.svc.cluster.local',
      ].join('\n'),
      takeaway: 'One name per member, and the Service name lists every ready member.',
    },
    checks: [
      {
        id: 'cka-2-3-headless-dns-q1',
        prompt:
          'web-2 exists but is not ready, and the headless Service has default settings. What does a lookup of web-2.nginx return?',
        options: [
          {
            id: 'a',
            label: 'No record until web-2 becomes ready.',
            correct: true,
            explanation:
              'Correct. Records are published for ready endpoints only, unless the Service sets publishNotReadyAddresses: true.',
          },
          {
            id: 'b',
            label: 'The Service ClusterIP.',
            correct: false,
            explanation: 'A headless Service has no ClusterIP; its names resolve to pod IPs.',
          },
        ],
      },
    ],
    parentAnchor: 'headless-service-dns',
    parentSectionTitle: SECTION_HEADLESS_DNS,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [DNS, SERVICE],
  },
  {
    id: 'cka-2-3-ordered-updates',
    number: 7,
    title: 'Ordered Starts, Partitions and maxUnavailable',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'With the default podManagementPolicy OrderedReady, web-1 is created only after web-0 is Running and Ready (and ready for minReadySeconds, if set), and scale-down removes the highest ordinal first. Parallel drops the waiting but keeps identities and claims. The default RollingUpdate replaces pods from the highest ordinal down, one at a time while maxUnavailable is 1; a larger maxUnavailable (never 0, and counting every unavailable pod) lets it delete that many at once under either policy. As of 2026-12 that field is beta and on by default in Kubernetes 1.37. A partition counts from the first ordinal: pods at or above ordinals.start + partition update. With three replicas starting at 0 and partition 2, only web-2 gets the new template, and lowering the partition continues the rollout. If a new template never becomes ready under OrderedReady, reverting the template is not enough: also delete the pods that run the bad version.',
    workedExample: {
      title: 'Canary one member',
      language: 'bash',
      code: [
        'kubectl patch sts web --type=merge -p \'{"spec":{"updateStrategy":{"rollingUpdate":{"partition":2}}}}\'',
        'kubectl set image sts/web nginx=nginx:1.30.8-alpine',
        'kubectl rollout status sts/web --timeout=300s',
        "kubectl get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}={.spec.containers[0].image}{\"\\n\"}{end}'",
      ].join('\n'),
      takeaway: 'Read the images back: only ordinals at or above start + partition changed.',
    },
    checks: [
      {
        id: 'cka-2-3-ordered-updates-q1',
        prompt:
          'A five-replica StatefulSet with ordinals starting at 0 has partition 4 and you change its image. Which pods change?',
        options: [
          {
            id: 'a',
            label: 'Only web-4.',
            correct: true,
            explanation: 'Correct. With the default start of 0, only ordinals greater than or equal to the partition receive the new template.',
          },
          {
            id: 'b',
            label: 'web-0 to web-3, keeping web-4 as the control.',
            correct: false,
            explanation: 'The partition protects the lower ordinals, not the higher ones.',
          },
        ],
      },
    ],
    parentAnchor: 'pod-management-updates-and-partitions',
    parentSectionTitle: SECTION_STS_UPDATES,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [STATEFULSET],
  },
  {
    id: 'cka-2-3-immutable-fields',
    number: 8,
    title: 'Fields an Update Cannot Change',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An update to a StatefulSet may change replicas, template, updateStrategy, ordinals, minReadySeconds, revisionHistoryLimit and persistentVolumeClaimRetentionPolicy. selector, serviceName, podManagementPolicy and volumeClaimTemplates are fixed at creation. In Kubernetes 1.37 the API server refuses a change to one of them field by field, for example: spec.podManagementPolicy: Invalid value: "Parallel": field is immutable. Older releases refused the same change with one spec: Forbidden message listing the fields that may change, so older guides quote that text. To change a fixed field, delete the StatefulSet with --cascade=orphan so its pods and claims stay, create it again with the same name and a selector that matches the pods, and let it adopt them. Adoption does not rewrite a running pod, so a new serviceName reaches the pods only as each is recreated, for example with kubectl rollout restart. A changed claim template applies only to claims created later; resize an existing claim on the PVC itself, where its StorageClass allows expansion.',
    workedExample: {
      title: 'The refusal, then the way around it',
      language: 'bash',
      code: [
        'kubectl patch sts web --type=merge -p \'{"spec":{"podManagementPolicy":"Parallel"}}\'',
        '# The StatefulSet "web" is invalid: spec.podManagementPolicy: Invalid value: "Parallel": field is immutable',
        'kubectl delete sts web --cascade=orphan',
        'kubectl apply -f web-statefulset.yaml   # the manifest with the new value',
      ].join('\n'),
      takeaway: 'Orphan, recreate, adopt: the pods and their claims keep running, and existing claims keep their size.',
    },
    checks: [
      {
        id: 'cka-2-3-immutable-fields-q1',
        prompt: 'Which StatefulSet change does the API server accept on an existing object?',
        options: [
          {
            id: 'a',
            label: 'Setting persistentVolumeClaimRetentionPolicy.whenScaled to Delete.',
            correct: true,
            explanation: 'Correct. The retention policy is one of the fields an update may change.',
          },
          {
            id: 'b',
            label: 'Renaming serviceName to point at a new headless Service.',
            correct: false,
            explanation: 'serviceName is fixed at creation and is refused with field is immutable.',
          },
        ],
      },
    ],
    parentAnchor: 'what-an-update-may-change',
    parentSectionTitle: SECTION_IMMUTABLE,
    labId: CKA_MODULE_2_3_LAB_ID,
    labUrl: CKA_MODULE_2_3_LAB_URL,
    sources: [STATEFULSET, STATEFULSET_API],
  },
];

export const CKA_MODULE_2_3_PACK: DailyPack = {
  id: 'cka-module-2.3',
  title: 'CKA DaemonSets & StatefulSets',
  subtitle:
    'Eight 3–5 minute units from CKA Module 2.3 — node coverage, placement, automatic tolerations, DaemonSet updates, stable identity and claims, per-pod DNS, partitions and immutable fields.',
  parentModulePath: CKA_MODULE_2_3_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_2_3_PARENT_TITLE,
  labId: CKA_MODULE_2_3_LAB_ID,
  labUrl: CKA_MODULE_2_3_LAB_URL,
  units: CKA_MODULE_2_3_UNITS,
};
