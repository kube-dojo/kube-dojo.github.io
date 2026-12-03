import type { DailyPack, DailySource, DailyUnit } from './types';

const LAB_ID = 'cka-2.5-resource-management';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-2.5-resource-management';
const CONTRACT_SECTION = 'Resource Contracts: Requests, Limits, and Units';
const SCHEDULING_SECTION = 'Scheduling, Pending Pods, and Node Pressure';
const RUNTIME_SECTION = 'Runtime Enforcement: CPU Throttling and OOMKilled';
const QOS_SECTION = 'Quality of Service Classes and Eviction Behavior';
const GOVERNANCE_SECTION = 'Namespace Governance with LimitRanges and ResourceQuotas';
const RESIZE_SECTION = 'Right-Sizing, Monitoring, and In-Place Resize';
const MANAGE_RESOURCES: DailySource = {
  title: 'Resource Management for Pods and Containers',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const POD_QOS: DailySource = {
  title: 'Pod Quality of Service Classes',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/',
};
const NODE_PRESSURE: DailySource = {
  title: 'Node-pressure Eviction',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/',
};
const LIMIT_RANGE: DailySource = {
  title: 'Limit Ranges',
  url: 'https://kubernetes.io/docs/concepts/policy/limit-range/',
};
const RESOURCE_QUOTAS: DailySource = {
  title: 'Resource Quotas',
  url: 'https://kubernetes.io/docs/concepts/policy/resource-quotas/',
};
const RESIZE: DailySource = {
  title: 'Resize CPU and Memory Resources assigned to Containers',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/',
};
const SET_RESOURCES: DailySource = {
  title: 'kubectl set resources',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-2-5-contract',
    number: 1,
    title: 'Requests place pods, limits cap them',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A request is the CPU or memory the scheduler reserves for a container when it chooses a node. A limit is the most the container may use once it runs. They answer different questions, so read them separately. If a container sets a limit but no request, the API server copies the limit into the request before any admission plugin runs, so a LimitRange default never replaces it. Watch the units: 100m of CPU is one tenth of a core, CPU finer than 1m is not accepted, Mi is a power of two while M is a power of ten, and a lowercase m on memory means milli, so 400m of memory is 0.4 bytes. A pod is scheduled as a unit, so check every container, sidecars included, before you judge its footprint.',
    workedExample: {
      title: 'Read the stored contract',
      language: 'bash',
      code: [
        "kubectl get pod web -o jsonpath='{.spec.containers[0].resources}{\"\\n\"}'",
        '# {"limits":{"cpu":"500m","memory":"256Mi"},"requests":{"cpu":"100m","memory":"128Mi"}}',
      ].join('\n'),
      takeaway: 'The stored spec, not the manifest you wrote, is what the scheduler and the kubelet use.',
    },
    checks: [
      {
        id: 'cka-2-5-contract-q1',
        prompt: 'A container sets limits of 500m CPU and 256Mi memory and no requests. The namespace has no LimitRange. What requests are stored?',
        options: [
          { id: 'a', label: '500m CPU and 256Mi memory', correct: true, explanation: 'The API server copies each limit into the missing request before admission, so the stored pod reserves its limits.' },
          { id: 'b', label: 'No requests at all', correct: false, explanation: 'A missing request is filled from the limit, so the pod still reserves capacity.' },
        ],
      },
    ],
    parentAnchor: 'resource-contracts-requests-limits-and-units',
    parentSectionTitle: CONTRACT_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MANAGE_RESOURCES],
  },
  {
    id: 'cka-2-5-pending',
    number: 2,
    title: 'Read a Pending pod as a capacity signal',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The scheduler does not look at live usage. It adds up the requests of the pods already on each node, compares the total with the node allocatable resources, and binds the new pod only where its requests fit. Allocatable is capacity minus what the node reserves for the system, the kubelet and the eviction threshold. A pod whose requests fit nowhere stays Pending, and its container never starts, so it has no logs. Read the PodScheduled condition or the FailedScheduling event: the message names the reason, such as Insufficient memory. Raising a limit never helps, because placement reads requests. Node pressure is a different, later problem: the kubelet evicts running pods when a signal such as memory.available crosses its threshold.',
    workedExample: {
      title: "Ask the scheduler why",
      language: 'bash',
      code: [
        "kubectl get pod big -o jsonpath='{.status.conditions[?(@.type==\"PodScheduled\")].message}{\"\\n\"}'",
        '# 0/3 nodes are available: 3 Insufficient memory. preemption: ...',
      ].join('\n'),
      takeaway: 'Compare the request with Allocatable and Allocated resources in kubectl describe node.',
    },
    checks: [
      {
        id: 'cka-2-5-pending-q1',
        prompt: 'kubectl top shows a quiet node, yet a new pod reports Insufficient memory. Why?',
        options: [
          { id: 'a', label: 'Requests already placed there fill its allocatable memory', correct: true, explanation: 'The scheduler counts requests, not live usage, so a quiet node can still be full.' },
          { id: 'b', label: 'The metrics are stale and the scheduler will retry with fresh ones', correct: false, explanation: 'Metrics do not feed the scheduler; only requests and allocatable do.' },
        ],
      },
    ],
    parentAnchor: 'scheduling-pending-pods-and-node-pressure',
    parentSectionTitle: SCHEDULING_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MANAGE_RESOURCES, NODE_PRESSURE],
  },
  {
    id: 'cka-2-5-runtime',
    number: 3,
    title: 'Tell throttling from an OOM kill',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The kubelet writes limits into the container cgroup. A CPU limit becomes a CFS quota: 500m means 50 ms of CPU time in every 100 ms period, so a busy container slows down but keeps running. A memory limit becomes memory.max, and a container that crosses it is killed by the kernel. Kubernetes reports that as reason OOMKilled in the container state, usually with exit code 137. Exit code 137 alone is not proof, because any SIGKILL produces it, so read the reason. After a restart, the evidence moves to lastState. A request does not protect a container from its own memory limit, and a container without a limit can still be killed when the whole node runs out of memory.',
    workedExample: {
      title: 'Read the previous termination',
      language: 'bash',
      code: [
        "kubectl get pod api -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason} {.status.containerStatuses[0].lastState.terminated.exitCode}{\"\\n\"}'",
        '# OOMKilled 137',
      ].join('\n'),
      takeaway: 'A restarted container can look healthy now; its last state tells you why it restarted.',
    },
    checks: [
      {
        id: 'cka-2-5-runtime-q1',
        prompt: 'A container with a 200m CPU limit has slow responses under load but no restarts. What is the likely cause?',
        options: [
          { id: 'a', label: 'CPU throttling by its CFS quota', correct: true, explanation: 'Reaching a CPU limit delays the container instead of killing it.' },
          { id: 'b', label: 'Repeated OOM kills', correct: false, explanation: 'An OOM kill would show restarts and reason OOMKilled in the last state.' },
        ],
      },
    ],
    parentAnchor: 'runtime-enforcement-cpu-throttling-and-oomkilled',
    parentSectionTitle: RUNTIME_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MANAGE_RESOURCES],
  },
  {
    id: 'cka-2-5-qos',
    number: 4,
    title: 'Predict QoS and eviction order',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Kubernetes records a QoS class in status.qosClass when the pod is created, and it never changes. Guaranteed needs CPU and memory limits on every container, init containers included, with each request equal to its limit. BestEffort means no CPU or memory requests or limits anywhere. Everything else is Burstable, so one sidecar without matching values makes the whole pod Burstable. Under memory pressure the kubelet does not rank pods by class: it evicts pods whose usage exceeds their requests first, by priority and then by the size of the excess, and pods within their requests last. A BestEffort pod requested nothing, so any memory it uses is excess. The class also sets each container OOM score: -997 for Guaranteed, 1000 for BestEffort.',
    workedExample: {
      title: 'A limits-only pod',
      language: 'yaml',
      code: ['resources:', '  limits:', '    cpu: 100m', '    memory: 64Mi'].join('\n'),
      takeaway: 'The copied requests equal the limits, so this single-container pod is Guaranteed.',
    },
    checks: [
      {
        id: 'cka-2-5-qos-q1',
        prompt: 'A pod requests 100m CPU and 128Mi memory, limits memory to 256Mi, and sets no CPU limit. Which class is it?',
        options: [
          { id: 'a', label: 'Burstable', correct: true, explanation: 'It has requests, but no CPU limit and an unequal memory pair, so it is not Guaranteed.' },
          { id: 'b', label: 'Guaranteed', correct: false, explanation: 'Guaranteed needs CPU and memory limits with requests equal to both.' },
        ],
      },
    ],
    parentAnchor: 'quality-of-service-classes-and-eviction-behavior',
    parentSectionTitle: QOS_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_QOS, NODE_PRESSURE],
  },
  {
    id: 'cka-2-5-governance',
    number: 5,
    title: 'Pair a quota with LimitRange defaults',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A LimitRange is namespace policy for single objects. Its admission plugin fills in missing requests and limits from defaultRequest and default, records what it added in the kubernetes.io/limit-ranger annotation, and refuses containers outside min, max or a limit-to-request ratio. A ResourceQuota caps the namespace total. When a quota tracks requests.cpu or requests.memory, every container must state that request, or the pod is refused with must specify. LimitRanger runs before the quota check, so defaults let ordinary pods through while still counting against the budget. Both act at admission: a refused pod is never stored, never reaches the scheduler, and the error names the plugin rule it broke. Neither rewrites pods that already exist.',
    workedExample: {
      title: 'A refusal from the quota',
      language: 'text',
      code: 'pods "web-2" is forbidden: exceeded quota: compute-quota, requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi',
      takeaway: 'The message names the quota and the requested, used and allowed amounts.',
    },
    checks: [
      {
        id: 'cka-2-5-governance-q1',
        prompt: 'A quota tracks requests.cpu and pods without resources are refused. What should you add?',
        options: [
          { id: 'a', label: 'A LimitRange with defaultRequest values', correct: true, explanation: 'Defaults are applied before the quota check, so the pods gain the request the quota needs.' },
          { id: 'b', label: 'A larger requests.cpu value in the quota', correct: false, explanation: 'The pods are refused for a missing request, not for exceeding the total.' },
        ],
      },
    ],
    parentAnchor: 'namespace-governance-with-limitranges-and-resourcequotas',
    parentSectionTitle: GOVERNANCE_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [LIMIT_RANGE, RESOURCE_QUOTAS],
  },
  {
    id: 'cka-2-5-resize',
    number: 6,
    title: 'Resize a pod, then fix the template',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'In-place resize changes the CPU and memory of a running pod through its resize subresource, without replacing the pod. With the default resizePolicy of NotRequired the kubelet updates the running container. The API server refuses a resize that would change the QoS class, remove a request or limit, or exceed the node allocatable capacity, and LimitRange and ResourceQuota still apply. Prove the result from status.containerStatuses[].resources and the absence of PodResizePending and PodResizeInProgress conditions, because spec only holds the desired values. A resize changes one pod: a Deployment creates replacements from its template, so make a lasting change there, for example with kubectl set resources, which rolls out new pods.',
    workedExample: {
      title: 'Raise CPU in place',
      language: 'bash',
      code: [
        '# web is a Burstable pod',
        'kubectl patch pod web --subresource resize \\',
        '  --patch \'{"spec":{"containers":[{"name":"app","resources":{"limits":{"cpu":"200m"}}}]}}\'',
        "kubectl get pod web -o jsonpath='{.status.containerStatuses[0].resources.limits.cpu}{\"\\n\"}'",
      ].join('\n'),
      takeaway: 'Expect 200m in status once the kubelet has applied the change.',
    },
    checks: [
      {
        id: 'cka-2-5-resize-q1',
        prompt: 'A resize would make a Burstable pod requests equal its limits for CPU and memory. What happens?',
        options: [
          { id: 'a', label: 'The API server refuses it', correct: true, explanation: 'A resize may not change the QoS class, and this one would make the pod Guaranteed.' },
          { id: 'b', label: 'The pod becomes Guaranteed without a restart', correct: false, explanation: 'The class is fixed for the life of the pod, so validation rejects the change.' },
        ],
      },
    ],
    parentAnchor: 'right-sizing-monitoring-and-in-place-resize',
    parentSectionTitle: RESIZE_SECTION,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RESIZE, SET_RESOURCES],
  },
];

export const CKA_MODULE_2_5_PACK: DailyPack = {
  id: 'cka-module-2.5',
  title: 'CKA Resource Management',
  subtitle: 'Six short lessons on requests and limits, Pending pods, OOM kills, QoS, namespace policy, and in-place resize.',
  parentModulePath: '/k8s/cka/part2-workloads-scheduling/module-2.5-resource-management/',
  parentModuleTitle: 'Module 2.5: Resource Management',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
