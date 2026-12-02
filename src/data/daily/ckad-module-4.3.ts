/**
 * Daily Dojo pack: eight units derived from CKAD Module 4.3 (Resource Requirements and Limits), renewed for Kubernetes 1.37 (#2280).
 * Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKAD_MODULE_4_3_PARENT_PATH = '/k8s/ckad/part4-environment/module-4.3-resources/';
export const CKAD_MODULE_4_3_PARENT_TITLE = 'Module 4.3: Resource Requirements and Limits';
export const CKAD_MODULE_4_3_LAB_ID = 'ckad-4.3-resources';
export const CKAD_MODULE_4_3_LAB_URL = 'https://killercoda.com/kubedojo/scenario/ckad-4.3-resources';

const MANAGE_RESOURCES = {
  title: 'Kubernetes Docs: Resource Management for Pods and Containers',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const EFFECTIVE_REQUESTS = {
  title: 'Kubernetes Docs: Effective Pod requests and limits',
  url: 'https://kubernetes.io/docs/concepts/resource-management/effective-pod-requests-limits/',
};
const SIDECAR_CONTAINERS = {
  title: 'Kubernetes Docs: Sidecar Containers',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/',
};
const ASSIGN_MEMORY = {
  title: 'Kubernetes Docs: Assign Memory Resources to Containers and Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/',
};
const POD_QOS = {
  title: 'Kubernetes Docs: Pod Quality of Service Classes',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/',
};
const NODE_PRESSURE_EVICTION = {
  title: 'Kubernetes Docs: Node-pressure Eviction',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/',
};
const RESIZE_RESOURCES = {
  title: 'Kubernetes Docs: Resize CPU and Memory Resources assigned to Containers',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/',
};
const KUBECTL_DESCRIBE = {
  title: 'Kubernetes Docs: kubectl describe',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/',
};
const LIMIT_RANGES = {
  title: 'Kubernetes Docs: Limit Ranges',
  url: 'https://kubernetes.io/docs/concepts/policy/limit-range/',
};
const RESOURCE_QUOTAS = {
  title: 'Kubernetes Docs: Resource Quotas',
  url: 'https://kubernetes.io/docs/concepts/policy/resource-quotas/',
};

export const CKAD_MODULE_4_3_UNITS: readonly DailyUnit[] = [
  {
    id: 'ckad-4-3-requests-vs-limits',
    number: 1,
    title: 'Requests Reserve, Limits Cap',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A request and a limit sit side by side in YAML but act at different times. The request is a reservation the scheduler checks before the pod runs: it places the pod only on a node whose allocatable capacity, minus the requests of pods already there, still covers it. The scheduler never looks at live usage, so an idle-looking node can still refuse a pod when its request ledger is full. The limit is enforced after the pod starts, by the kernel through cgroups. CPU above the limit is throttled: the container keeps running, only slower. Memory at the limit cannot be slowed, so the kernel OOM-kills the process and Kubernetes reports the reason OOMKilled. The request also matters at runtime: under CPU contention busy containers split CPU time in proportion to weights derived from their requests (a relative share, not a fixed allowance), and it helps decide eviction order when the node runs short of memory.',
    workedExample: {
      title: 'One container, two questions',
      language: 'yaml',
      code: [
        'resources:',
        '  requests:          # "Can this pod fit here?" (scheduler)',
        '    cpu: "100m"',
        '    memory: "256Mi"',
        '  limits:            # "What happens after it starts?" (kernel)',
        '    cpu: "500m"      # above this: throttled',
        '    memory: "512Mi"  # at this: OOMKilled',
      ].join('\n'),
      takeaway: 'Unschedulable points at requests and capacity; slow points at CPU limits; OOMKilled points at the memory limit or a node out of memory.',
    },
    checks: [
      {
        id: 'ckad-4-3-requests-vs-limits-q1',
        prompt: 'A pod stays Pending with Insufficient cpu. A teammate raises its CPU limit from 500m to 2. What happens?',
        options: [
          {
            id: 'a',
            label: 'It schedules, because a higher limit gives the scheduler more room.',
            correct: false,
            explanation: 'The scheduler fits requests, not limits, so a larger limit changes nothing about placement.',
          },
          {
            id: 'b',
            label: 'It stays Pending, because the request is unchanged.',
            correct: true,
            explanation: 'Correct. Only a smaller request or more free allocatable capacity can let it fit.',
          },
        ],
      },
      {
        id: 'ckad-4-3-requests-vs-limits-q2',
        prompt: 'A running container tries to use more CPU than its limit. What does Kubernetes do?',
        options: [
          {
            id: 'a',
            label: 'The kernel throttles it and it keeps running.',
            correct: true,
            explanation: 'Correct. CPU is compressible, so exceeding the limit costs time, not the process.',
          },
          {
            id: 'b',
            label: 'The kernel kills it and the reason is OOMKilled.',
            correct: false,
            explanation: 'OOMKilled is the memory limit outcome. CPU above the limit is throttled instead.',
          },
        ],
      },
    ],
    parentAnchor: 'requests-limits-and-the-schedulers-promise',
    parentSectionTitle: "Requests, Limits, and the Scheduler's Promise",
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [MANAGE_RESOURCES],
  },
  {
    id: 'ckad-4-3-writing-specs',
    number: 2,
    title: 'Units, Placement, and What the API Server Stores',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'CPU is counted in cores: 1 equals 1000m, so 250m is a quarter core and 0.1 equals 100m; the documentation gives 1m as the finest CPU precision, so write whole millicores. Memory takes binary suffixes such as Mi and Gi (1024-based) or decimal ones such as M and G (1000-based), and the case matters: 400m of memory means 0.4 bytes, which the API server stores with only a warning about a fractional byte value. The stanza goes under each container, and in a Deployment under spec.template.spec.containers[], where kubectl set resources can also edit it and start a rollout. Two rules decide what the API server stores. A request larger than its matching limit is rejected as invalid with a message ending in must be less than or equal to cpu limit (or memory limit). A limit without a request is accepted and defaulted: the API server copies the limit into the missing request. So the object you read back can differ from the YAML you wrote, and a LimitRange in the namespace can add more values on top.',
    workedExample: {
      title: 'Limits only, read back',
      language: 'bash',
      code: [
        "kubectl run guaranteed --image=busybox:1.37.0 --restart=Never --dry-run=client -o yaml -- sleep 3600 > pod.yaml",
        '# add under the container: resources: {limits: {cpu: 100m, memory: 64Mi}}',
        'kubectl apply -f pod.yaml',
        "kubectl get pod guaranteed -o jsonpath='{.spec.containers[0].resources}'",
        '# {"limits":{"cpu":"100m","memory":"64Mi"},"requests":{"cpu":"100m","memory":"64Mi"}}',
      ].join('\n'),
      takeaway: 'Read the stored pod, not your file: defaulting and admission policy can both change resources.',
    },
    checks: [
      {
        id: 'ckad-4-3-writing-specs-q1',
        prompt: 'A container sets requests.memory: 512Mi and limits.memory: 256Mi. What happens when you create the pod?',
        options: [
          {
            id: 'a',
            label: 'The API server rejects it because a request may not exceed its limit.',
            correct: true,
            explanation: 'Correct. Validation refuses the pod before it is stored, so the scheduler never sees it.',
          },
          {
            id: 'b',
            label: 'It is stored, then stays Pending.',
            correct: false,
            explanation: 'Pending needs a stored pod. This one fails validation at creation time.',
          },
          {
            id: 'c',
            label: 'Kubernetes lowers the request to 256Mi.',
            correct: false,
            explanation: 'Defaulting only fills in a missing request; it never rewrites one you set.',
          },
        ],
      },
    ],
    parentAnchor: 'writing-resource-specs-that-kubernetes-can-admit',
    parentSectionTitle: 'Writing Resource Specs That Kubernetes Can Admit',
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [MANAGE_RESOURCES],
  },
  {
    id: 'ckad-4-3-multi-container-math',
    number: 3,
    title: 'Init Containers, Sidecars, and the Effective Request',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The scheduler reserves one number per resource for the whole pod, the effective request, and computes it in two phases. In the initialization phase, regular init containers run one at a time; while each runs, any sidecar declared before it in initContainers (an init container with restartPolicy: Always) is already running. So for each init container add its request to the requests of the sidecars declared before it, and take the highest result. In the running phase, all sidecars and all app containers run together, so add them all. The pod reserves the higher of the two phases, plus any RuntimeClass overhead. Declaration order matters: a heavy init container declared after a sidecar needs room for both. A newer, beta field, spec.resources, can instead set one budget for the whole pod; its request must be at least the containers\' aggregate request computed by this same two-phase rule.',
    workedExample: {
      title: 'Sidecar first, then a migration',
      language: 'text',
      code: [
        'initContainers: log-agent (sidecar, 100m), migrate (200m)',
        'containers:     app (50m)',
        '',
        'init phase:    migrate 200m + log-agent 100m = 300m',
        'running phase: log-agent 100m + app 50m      = 150m',
        'effective request = max(300m, 150m)          = 300m',
      ].join('\n'),
      takeaway: 'Compute both phases; the scheduler reserves the larger, so a startup step can be the real sizing constraint.',
    },
    checks: [
      {
        id: 'ckad-4-3-multi-container-math-q1',
        prompt: 'A pod has initContainers [migrate 400m, proxy sidecar 100m] in that order and one app container at 200m. What CPU does the scheduler reserve?',
        options: [
          {
            id: 'a',
            label: '500m, because the sidecar runs during the migration.',
            correct: false,
            explanation: 'The sidecar is declared after migrate, so it has not started while migrate runs.',
          },
          {
            id: 'b',
            label: '400m: the init phase needs 400m and the running phase 300m.',
            correct: true,
            explanation: 'Correct. migrate runs alone, then proxy and app run together at 300m; the higher phase wins.',
          },
          {
            id: 'c',
            label: '700m, the sum of all three containers.',
            correct: false,
            explanation: 'Regular init containers finish before the app starts, so their requests are never summed with it.',
          },
        ],
      },
    ],
    parentAnchor: 'multi-container-resource-math',
    parentSectionTitle: 'Multi-Container Resource Math',
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [EFFECTIVE_REQUESTS, SIDECAR_CONTAINERS],
  },
  {
    id: 'ckad-4-3-oomkilled',
    number: 4,
    title: 'Proving an OOM Kill',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'OOMKilled means the kernel OOM killer ended the container process, which the kubelet then restarts according to the pod restartPolicy. Usually the container reached its own memory limit, but when the whole node runs out of memory first, the kernel picks a victim by OOM score, even a container without a limit. The proof lives in the container status: lastState.terminated.reason is OOMKilled for the previous run, while the current state may already look healthy or show CrashLoopBackOff. Exit code 137 (128 plus SIGKILL) usually comes with it, but any forced kill produces 137, so the reason field, not the code, is the evidence. The STATUS column of kubectl get pod is a hint, not proof. Node-pressure eviction, by the kubelet, is a separate path that removes whole pods. Raising a memory limit is not automatically the fix: check usage against the limit and the node MemoryPressure condition first, because a bigger limit moves the risk to the node.',
    workedExample: {
      title: 'Wait for the reason, with a bound',
      language: 'bash',
      code: [
        'kubectl wait pod/memory-hog --timeout=180s \\',
        "  --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled &&",
        "kubectl get pod memory-hog -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'",
        '# pod/memory-hog condition met',
        '# 137',
      ].join('\n'),
      takeaway: 'Prove the claim from the object state with a bounded wait whose exit status gates the next command.',
    },
    checks: [
      {
        id: 'ckad-4-3-oomkilled-q1',
        prompt: 'A restarted container shows exit code 137 in its last state, but the reason field is Error. What can you conclude?',
        options: [
          {
            id: 'a',
            label: 'It was OOMKilled, because 137 always means out of memory.',
            correct: false,
            explanation: '137 means SIGKILL, which also comes from a grace period running out or a manual kill.',
          },
          {
            id: 'b',
            label: 'It was killed with SIGKILL, but the evidence does not show an OOM kill.',
            correct: true,
            explanation: 'Correct. Only the reason OOMKilled proves memory enforcement; look at events and probes next.',
          },
        ],
      },
    ],
    parentAnchor: 'runtime-enforcement-oomkills-throttling-and-qos',
    parentSectionTitle: 'Runtime Enforcement: OOMKills, Throttling, and QoS',
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [ASSIGN_MEMORY, MANAGE_RESOURCES],
  },
  {
    id: 'ckad-4-3-qos-eviction',
    number: 5,
    title: 'QoS Classes and Who Goes First Under Pressure',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Kubernetes stores a QoS class in status.qosClass, and it never changes for the life of the pod. For a pod without pod-level resources: Guaranteed means every container has a CPU and a memory request and limit, and each request equals its limit. BestEffort means no container has any CPU or memory request or limit. Everything else is Burstable. Pod-level CPU and memory in spec.resources, when set, decide the class instead. Because a limit without a request is copied into the request, a container with only CPU and memory limits makes the pod Guaranteed, not BestEffort. The class sets each container\'s out-of-memory score, so under a node-wide memory shortage the kernel prefers to kill BestEffort containers. The kubelet\'s own eviction ranking does not read the class: it ranks pods by whether usage exceeds requests, then by priority, then by how far usage exceeds requests. A BestEffort pod\'s request is zero, so it is always over; that is why the class predicts eviction order and why raising a request improves a pod\'s standing.',
    workedExample: {
      title: 'Three pods, three classes',
      language: 'text',
      code: [
        'besteffort  resources: {}                                   -> BestEffort',
        'burstable   requests cpu 50m/mem 32Mi, limits 100m/64Mi     -> Burstable',
        'guaranteed  limits cpu 100m/mem 64Mi only (requests copied) -> Guaranteed',
      ].join('\n'),
      takeaway: 'Predict the class from the stored pod, then confirm with kubectl get pod NAME -o jsonpath={.status.qosClass}.',
    },
    checks: [
      {
        id: 'ckad-4-3-qos-eviction-q1',
        prompt: 'A single-container pod sets only limits.memory: 128Mi. What QoS class does it get?',
        options: [
          {
            id: 'a',
            label: 'Guaranteed, because the memory request is copied from the limit.',
            correct: false,
            explanation: 'Guaranteed also needs a CPU request and limit, and this container has no CPU values at all.',
          },
          {
            id: 'b',
            label: 'Burstable.',
            correct: true,
            explanation: 'Correct. It has a memory request and limit but no CPU values, so it is neither Guaranteed nor BestEffort.',
          },
          {
            id: 'c',
            label: 'BestEffort, because no requests were written.',
            correct: false,
            explanation: 'The copied request and the limit both count; BestEffort needs no CPU or memory values at all.',
          },
        ],
      },
    ],
    parentAnchor: 'runtime-enforcement-oomkills-throttling-and-qos',
    parentSectionTitle: 'Runtime Enforcement: OOMKills, Throttling, and QoS',
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [POD_QOS, NODE_PRESSURE_EVICTION],
  },
  {
    id: 'ckad-4-3-in-place-resize',
    number: 6,
    title: 'Resizing a Running Pod In Place',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'In-place resize is stable: you change a running pod\'s CPU and memory through its resize subresource, with kubectl patch pod NAME --subresource resize (a client of at least 1.32), and the kubelet applies the values to the running container, by default without a restart. spec holds the desired values; status.containerStatuses[].resources shows what the container actually has, so read status to prove the change. A PodResizeInProgress condition means the kubelet is applying it; PodResizePending with reason Deferred means it may fit later, and Infeasible means it never will on this node. A resize whose requests exceed the node\'s allocatable is refused at submission by the PodResizeValidator admission plugin. The rules: only CPU and memory, no removing requests or limits, the QoS class may not change, and LimitRange and ResourceQuota still apply. Resize touches one pod: a Deployment\'s template still holds the old values, so the next replacement pod reverts.',
    workedExample: {
      title: 'Raise CPU, then prove it from status',
      language: 'bash',
      code: [
        'kubectl patch pod burstable --subresource resize --patch \\',
        '  \'{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"80m"},"limits":{"cpu":"200m"}}}]}}\'',
        "kubectl wait pod/burstable --timeout=120s --for=jsonpath='{.status.containerStatuses[0].resources.limits.cpu}'=200m &&",
        "  kubectl get pod burstable -o jsonpath='{.status.containerStatuses[0].restartCount}'",
        '# pod/burstable condition met',
        '# 0',
      ].join('\n'),
      takeaway: 'Resize for an immediate fix, then change the template so the size survives the next rollout.',
    },
    checks: [
      {
        id: 'ckad-4-3-in-place-resize-q1',
        prompt: 'You resize a Burstable pod so every CPU and memory request equals its limit. What happens?',
        options: [
          {
            id: 'a',
            label: 'The pod becomes Guaranteed without a restart.',
            correct: false,
            explanation: 'The QoS class is fixed for the life of the pod, and resize may not change it.',
          },
          {
            id: 'b',
            label: 'The API server refuses: Pod QOS Class may not change as a result of resizing.',
            correct: true,
            explanation: 'Correct. Keep at least one request below its limit to stay Burstable, or recreate the pod.',
          },
        ],
      },
    ],
    parentAnchor: 'resizing-a-running-pod-in-place',
    parentSectionTitle: 'Resizing a Running Pod In Place',
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [RESIZE_RESOURCES],
  },
  {
    id: 'ckad-4-3-pending-scheduling',
    number: 7,
    title: 'Reading Why a Pod Is Pending',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Pending covers two situations, so check PodScheduled first. A scheduled pod that is still Pending is waiting on its containers (image pulls, volumes): read their waiting reasons and events. When PodScheduled is False with reason Unschedulable, placement failed, and the condition message, repeated in a FailedScheduling event, starts with a per-node summary such as 0/3 nodes are available: 3 Insufficient cpu. and then reports what preemption found. The scheduler compares the pod\'s effective request with each node\'s allocatable capacity minus the requests already bound there, so compare it with the node\'s Allocatable and Allocated resources sections in kubectl describe node. Capacity is the raw hardware; allocatable is what remains for pods after system and kubelet reservations. The fixes are a smaller honest request, moving or scaling other workloads, or more capacity. A bigger limit never helps, and the same message can also name taints or selectors, so read the whole line.',
    workedExample: {
      title: 'Condition message, then the node',
      language: 'bash',
      code: [
        "kubectl get pod too-big -o jsonpath='{.status.conditions[?(@.type==\"PodScheduled\")].message}'",
        '# 0/1 nodes are available: 1 Insufficient cpu. ...',
        'kubectl describe node NODE | grep -A8 "Allocated resources"',
      ].join('\n'),
      takeaway: 'Read the scheduler\'s own message before editing YAML; it names the resource that did not fit.',
    },
    checks: [
      {
        id: 'ckad-4-3-pending-scheduling-q1',
        prompt: 'A node shows 70% idle CPU in a dashboard, yet a pod requesting 1 CPU is Pending with Insufficient cpu. Why?',
        options: [
          {
            id: 'a',
            label: 'The scheduler counts requests already bound to the node, not live usage.',
            correct: true,
            explanation: 'Correct. Reservations can fill allocatable capacity while the processes themselves sit idle.',
          },
          {
            id: 'b',
            label: 'The dashboard is wrong; the scheduler measures CPU usage directly.',
            correct: false,
            explanation: 'The scheduler never measures usage. It fits declared requests against allocatable capacity.',
          },
        ],
      },
    ],
    parentAnchor: 'scheduling-namespace-policy-and-capacity-signals',
    parentSectionTitle: 'Scheduling, Namespace Policy, and Capacity Signals',
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [MANAGE_RESOURCES, KUBECTL_DESCRIBE],
  },
  {
    id: 'ckad-4-3-limitrange-quota',
    number: 8,
    title: 'LimitRange Defaults and ResourceQuota Budgets',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Both objects act at admission, before the scheduler. Creating one never rewrites existing pods; they check new pods and later in-place resize requests. A LimitRange fills in default requests and limits for containers that omit them, records what it set in the kubernetes.io/limit-ranger annotation, and refuses containers outside its min, max or limit-to-request ratio with a Forbidden error such as maximum memory usage per Container is 128Mi, but limit is 256Mi. It does not check its defaults against what a pod sets, so a default limit below an explicit request produces an invalid pod. A ResourceQuota caps namespace totals such as requests.memory, limits.cpu or pods; once it tracks CPU or memory, each container of a pod without pod-level resources must state that resource, or be given it by a LimitRange, and a pod that would exceed the budget is refused with exceeded quota, listing requested, used and limited. For a Deployment, the Deployment is created and its ReplicaSet reports FailedCreate.',
    workedExample: {
      title: 'Second defaulted pod over budget',
      language: 'text',
      code: [
        'LimitRange defaultRequest memory 32Mi; ResourceQuota requests.memory 48Mi',
        'kubectl run defaulted   ... -> created (32Mi used)',
        'kubectl run defaulted-2 ... -> Error from server (Forbidden): ... exceeded quota: compute-quota,',
        '  requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi',
      ].join('\n'),
      takeaway: 'An admission refusal means the scheduler never saw the pod: debug the namespace policy, not the nodes.',
    },
    checks: [
      {
        id: 'ckad-4-3-limitrange-quota-q1',
        prompt: 'A namespace has a ResourceQuota on requests.cpu and no LimitRange. A pod with no resources is created. What happens?',
        options: [
          {
            id: 'a',
            label: 'It is admitted as BestEffort and counts as zero.',
            correct: false,
            explanation: 'A quota that tracks requests.cpu needs each new pod to state a CPU request.',
          },
          {
            id: 'b',
            label: 'Quota admission refuses it because it does not state a CPU request.',
            correct: true,
            explanation: 'Correct. Add a request, or add a LimitRange whose defaults give the quota something to count.',
          },
        ],
      },
    ],
    parentAnchor: 'scheduling-namespace-policy-and-capacity-signals',
    parentSectionTitle: 'Scheduling, Namespace Policy, and Capacity Signals',
    labId: CKAD_MODULE_4_3_LAB_ID,
    labUrl: CKAD_MODULE_4_3_LAB_URL,
    sources: [LIMIT_RANGES, RESOURCE_QUOTAS],
  },
];

export const CKAD_MODULE_4_3_PACK: DailyPack = {
  id: 'ckad-module-4.3',
  title: 'CKAD Resource Requirements and Limits',
  subtitle:
    'Eight 3–5 minute units from CKAD Module 4.3 — requests and limits, what the API server stores, init and sidecar math, OOM kills, QoS and eviction, in-place resize, Pending pods, and LimitRange and ResourceQuota.',
  parentModulePath: CKAD_MODULE_4_3_PARENT_PATH,
  parentModuleTitle: CKAD_MODULE_4_3_PARENT_TITLE,
  labId: CKAD_MODULE_4_3_LAB_ID,
  labUrl: CKAD_MODULE_4_3_LAB_URL,
  units: CKAD_MODULE_4_3_UNITS,
};
