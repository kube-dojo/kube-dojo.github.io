/**
 * Daily Dojo pack: nine units derived from CKA Module 5.4 (Worker Node Failures), renewed for
 * Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_5_4_PARENT_MODULE_PATH = '/k8s/cka/part5-troubleshooting/module-5.4-worker-nodes/';
export const CKA_5_4_PARENT_MODULE_TITLE = 'Module 5.4: Worker Node Failures';
export const CKA_5_4_LAB_ID = 'cka-5.4-worker-nodes';
export const CKA_5_4_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-5.4-worker-nodes';

const NODE_STATUS_SOURCE = {
  title: 'Kubernetes Docs: Node Status',
  url: 'https://kubernetes.io/docs/reference/node/node-status/',
};
const TAINTS_SOURCE = {
  title: 'Kubernetes Docs: Taints and Tolerations',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
};
const NODE_PRESSURE_SOURCE = {
  title: 'Kubernetes Docs: Node-pressure Eviction',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/',
};
const CRICTL_SOURCE = {
  title: 'Kubernetes Docs: Debugging Kubernetes nodes with crictl',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/',
};
const READING = { title: 'Reading Node Status Like an Operator', anchor: 'reading-node-status-like-an-operator' };
const TIMING = { title: 'Taints, Evictions, and Node Failure Timing', anchor: 'taints-evictions-and-node-failure-timing' };
const KUBELET = { title: 'Debugging kubelet and Runtime Integration', anchor: 'debugging-kubelet-and-runtime-integration' };
const PRESSURE = {
  title: 'Resource Pressure, Local Evictions, and Host Survival',
  anchor: 'resource-pressure-local-evictions-and-host-survival',
};
const RECOVERY = { title: 'Network, Shutdown, and Recovery Paths', anchor: 'network-shutdown-and-recovery-paths' };

export const CKA_MODULE_5_4_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-5-4-notready-false-or-unknown',
    number: 1,
    title: 'NotReady Hides Two Different Failures',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The STATUS column of kubectl get nodes prints Ready only when the Ready condition is True. For both False and Unknown it prints NotReady, so the column cannot tell you which failure you have. False means the kubelet is alive and reporting a problem; its reason (KubeletNotReady) and message name it, for example a container runtime that is down. Unknown means nobody is reporting: the node controller has not heard a heartbeat within the grace period and set the conditions to Unknown itself, with reason NodeStatusUnknown. Read the condition, not the column.',
    workedExample: {
      title: 'Reading the Ready condition behind NotReady',
      language: 'bash',
      code: [
        'kubectl get nodes',
        '# worker-2   NotReady   <none>   12d   v1.37.0   (illustrative)',
        "kubectl get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type==\"Ready\")].status,REASON:.status.conditions[?(@.type==\"Ready\")].reason'",
        '# worker-2   Unknown   NodeStatusUnknown',
      ].join('\n'),
      takeaway:
        'Unknown with NodeStatusUnknown sends you to the kubelet and the network path to the API; False with KubeletNotReady sends you to the dependency its message names.',
    },
    checks: [
      {
        id: 'cka-5-4-notready-false-or-unknown-q1',
        prompt: 'kubectl get nodes shows worker-2 as NotReady. What does that alone tell you?',
        options: [
          {
            id: 'a',
            label: 'The kubelet on worker-2 is definitely stopped.',
            correct: false,
            explanation:
              'A running kubelet that reports a runtime or network problem also produces NotReady, with Ready=False instead of Unknown.',
          },
          {
            id: 'b',
            label: 'Only that the Ready condition is not True; you must read its status, reason and message.',
            correct: true,
            explanation:
              'Correct. kubectl prints NotReady for both False and Unknown, which point to different layers.',
          },
          {
            id: 'c',
            label: 'The node is cordoned for maintenance.',
            correct: false,
            explanation: 'A cordoned node shows SchedulingDisabled, which comes from spec.unschedulable, not from Ready.',
          },
        ],
      },
    ],
    parentAnchor: READING.anchor,
    parentSectionTitle: READING.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [NODE_STATUS_SOURCE],
  },
  {
    id: 'cka-5-4-heartbeat-grace',
    number: 2,
    title: 'Heartbeats, the Grace Period and Running Containers',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Each kubelet renews a Lease with its node name in the kube-node-lease namespace every 10 seconds, and rewrites the full Node status on change or every 5 minutes. When no heartbeat arrives for the node-monitor-grace-period, 50 seconds by default, the node controller sets the conditions to Unknown, taints the node unreachable and marks its pods not ready so Services stop routing to them. None of that stops a container. The runtime on the host can keep running every workload while the API has no current view of it.',
    workedExample: {
      title: 'Checking the last heartbeat',
      language: 'bash',
      code: [
        "kubectl get lease worker-2 -n kube-node-lease -o jsonpath='{.spec.renewTime}{\"\\n\"}'",
        'date -u +%Y-%m-%dT%H:%M:%SZ',
        '# A renewTime minutes old: the kubelet has stopped renewing.',
        '# On the node, crictl ps can still list Running containers.',
      ].join('\n'),
      takeaway:
        'A stale Lease explains Unknown; crictl on the node shows whether the workloads themselves are still running.',
    },
    checks: [
      {
        id: 'cka-5-4-heartbeat-grace-q1',
        prompt: 'The kubelet on a worker was stopped 20 seconds ago. What does the API most likely show for that node?',
        options: [
          {
            id: 'a',
            label: 'Ready=Unknown, because the first missed heartbeat flips it.',
            correct: false,
            explanation: 'The node controller waits for the 50-second grace period before setting Unknown.',
          },
          {
            id: 'b',
            label: 'Still Ready=True, because the 50-second grace period has not passed.',
            correct: true,
            explanation:
              'Correct. The last Lease renewal is still inside the grace period, so the controller has not changed the conditions yet.',
          },
          {
            id: 'c',
            label: 'The node object is deleted and must be re-registered.',
            correct: false,
            explanation: 'Missed heartbeats never delete the Node object; they change its conditions and taints.',
          },
        ],
      },
    ],
    parentAnchor: READING.anchor,
    parentSectionTitle: READING.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [
      NODE_STATUS_SOURCE,
      { title: 'Kubernetes Docs: Leases', url: 'https://kubernetes.io/docs/concepts/architecture/leases/' },
    ],
  },
  {
    id: 'cka-5-4-toleration-window',
    number: 3,
    title: 'Why Pods Linger on a Failed Node',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Ready condition that stays False gets the node.kubernetes.io/not-ready taint; one that stays Unknown gets node.kubernetes.io/unreachable. Both carry NoSchedule and NoExecute effects. Unless a pod or its controller sets these tolerations itself, admission gives every pod a NoExecute toleration for both taints with tolerationSeconds: 300. So ordinary pods stay bound for five minutes after the taint appears, on top of the 50 seconds before Unknown. DaemonSet pods tolerate both taints with no time limit and are never evicted for them. Eviction rates are also throttled when a whole zone is unhealthy.',
    workedExample: {
      title: 'Taints on the node, tolerations on the pod',
      language: 'bash',
      code: [
        "kubectl get node worker-2 -o jsonpath='{range .spec.taints[*]}{.key}{\":\"}{.effect}{\"\\n\"}{end}'",
        '# node.kubernetes.io/unreachable:NoSchedule',
        '# node.kubernetes.io/unreachable:NoExecute',
        "kubectl get pod web-7f9c -o jsonpath='{.spec.tolerations}'",
      ].join('\n'),
      takeaway:
        'A pod still on an unreachable node after two minutes is usually inside its toleration window, not proof of a broken scheduler.',
    },
    checks: [
      {
        id: 'cka-5-4-toleration-window-q1',
        prompt:
          'A node became unreachable three minutes ago and its Deployment pods have not been replaced. What is the most likely explanation?',
        options: [
          {
            id: 'a',
            label: 'The taint-eviction-controller is broken and must be restarted.',
            correct: false,
            explanation: 'Nothing is wrong yet: the default 300-second toleration has not expired.',
          },
          {
            id: 'b',
            label: 'The pods carry the default 300-second NoExecute toleration for the unreachable taint.',
            correct: true,
            explanation:
              'Correct. Replacement is deliberately delayed so short interruptions do not cause churn; check tolerations and capacity before forcing anything.',
          },
          {
            id: 'c',
            label: 'Deployment pods are never evicted from unreachable nodes.',
            correct: false,
            explanation: 'Only DaemonSet pods tolerate the taint without a time limit; ordinary pods are evicted after their window.',
          },
        ],
      },
    ],
    parentAnchor: TIMING.anchor,
    parentSectionTitle: TIMING.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [
      TAINTS_SOURCE,
      {
        title: 'Kubernetes Docs: Admission Control, DefaultTolerationSeconds',
        url: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#defaulttolerationseconds',
      },
    ],
  },
  {
    id: 'cka-5-4-kubelet-first-error',
    number: 4,
    title: 'Find the kubelet’s First Error Before Restarting',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'On the node, read before you restart: systemctl status kubelet, then journalctl -u kubelet for the first error, not the loudest repeat. Many kubelet start failures are deterministic and return after every restart. Three are deliberate defaults: failSwapOn refuses to start with swap on, failCgroupV1 refuses a cgroup v1 host, and a 1.37 kubelet refuses removed cAdvisor flags such as --containerd left in an old unit. systemctl cat kubelet shows the unit with every drop-in, and after editing one you need systemctl daemon-reload before the restart takes effect.',
    workedExample: {
      title: 'Read, then restart',
      language: 'bash',
      code: [
        'sudo systemctl status kubelet',
        'sudo journalctl -u kubelet --since "10 minutes ago" | grep -i -m 5 error',
        'systemctl cat kubelet   # unit plus every drop-in',
        '# After fixing a unit or drop-in:',
        'sudo systemctl daemon-reload && sudo systemctl restart kubelet',
      ].join('\n'),
      takeaway:
        'If the same error returns after a restart, the restart was a test, not a fix: go back to the configuration the log names.',
    },
    checks: [
      {
        id: 'cka-5-4-kubelet-first-error-q1',
        prompt:
          'You fixed a wrong flag in a kubelet systemd drop-in and ran systemctl restart kubelet, but the journal still shows the old flag. Why?',
        options: [
          {
            id: 'a',
            label: 'systemd has not reloaded the edited drop-in; run systemctl daemon-reload, then restart.',
            correct: true,
            explanation: 'Correct. systemd keeps the unit definition it loaded until daemon-reload re-reads the files.',
          },
          {
            id: 'b',
            label: 'The kubelet reads drop-ins only at node boot.',
            correct: false,
            explanation: 'A daemon-reload plus restart is enough; no reboot is needed.',
          },
          {
            id: 'c',
            label: 'The flag must be changed in the kubelet-config ConfigMap instead.',
            correct: false,
            explanation: 'Command-line flags come from the unit and its drop-ins; the ConfigMap feeds config.yaml.',
          },
        ],
      },
    ],
    parentAnchor: KUBELET.anchor,
    parentSectionTitle: KUBELET.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Configuring each kubelet in your cluster using kubeadm',
        url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/',
      },
      { title: 'Kubernetes Docs: About cgroup v2', url: 'https://kubernetes.io/docs/concepts/architecture/cgroups/' },
    ],
  },
  {
    id: 'cka-5-4-runtime-down',
    number: 5,
    title: 'The Runtime-Down Fingerprint',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'When containerd or CRI-O stops answering, the kubelet is still alive, so the node does not go Unknown. The kubelet logs "Container runtime sanity check failed" with an error naming the CRI socket, and once the runtime has not answered for 30 seconds it reports Ready=False, reason KubeletNotReady, with a message that includes "container runtime is down". The node controller then adds the not-ready taints. Restarting the kubelet changes nothing; check the runtime service, the socket path and crictl, which talks to the runtime directly.',
    workedExample: {
      title: 'Confirming the runtime, not the kubelet',
      language: 'bash',
      code: [
        "kubectl get node worker-2 -o jsonpath='{.status.conditions[?(@.type==\"Ready\")].message}'",
        '# ... container runtime is down ...   (illustrative)',
        '# On the node:',
        'sudo systemctl status containerd',
        'ls -la /run/containerd/containerd.sock',
        'sudo crictl info',
      ].join('\n'),
      takeaway: 'False plus a runtime message points at the runtime; Unknown points at the kubelet or the network.',
    },
    checks: [
      {
        id: 'cka-5-4-runtime-down-q1',
        prompt:
          'A node shows Ready=False with "container runtime is down", and systemctl reports the kubelet active. What is the strongest next step?',
        options: [
          {
            id: 'a',
            label: 'Restart the kubelet until the message clears.',
            correct: false,
            explanation: 'The kubelet is only reporting its dependency; a restart repeats the same check against the same dead runtime.',
          },
          {
            id: 'b',
            label: 'Check systemctl status containerd, the socket, and crictl info on the node.',
            correct: true,
            explanation: 'Correct. These test the runtime layer directly and show whether it is stopped, misconfigured or broken.',
          },
          {
            id: 'c',
            label: 'Delete the node so its pods move elsewhere.',
            correct: false,
            explanation: 'Deleting the node object removes API state without fixing or even diagnosing the runtime.',
          },
        ],
      },
    ],
    parentAnchor: KUBELET.anchor,
    parentSectionTitle: KUBELET.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [CRICTL_SOURCE, NODE_STATUS_SOURCE],
  },
  {
    id: 'cka-5-4-effective-kubelet-config',
    number: 6,
    title: 'Read the Configuration the kubelet Actually Uses',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A kubeadm node spreads kubelet settings over several files: /var/lib/kubelet/config.yaml for the cluster-wide configuration, instance-config.yaml for per-node values such as containerRuntimeEndpoint, kubeadm-flags.env and the systemd drop-ins for flags. A kubelet started with --config-dir also merges *.conf drop-in files in name order, and command-line flags win over every file. Reconstructing that by hand is slow and error-prone. The configz endpoint, reached through the API server node proxy, returns the configuration the running kubelet merged.',
    workedExample: {
      title: 'Asking the running kubelet',
      language: 'bash',
      code: [
        'kubectl get --raw "/api/v1/nodes/worker-2/proxy/configz" \\',
        "  | jq '.kubeletconfig | {containerRuntimeEndpoint, evictionHard, shutdownGracePeriod}'",
      ].join('\n'),
      takeaway:
        'When a threshold, endpoint or shutdown setting misbehaves, compare configz with the files; the difference is the clue.',
    },
    checks: [
      {
        id: 'cka-5-4-effective-kubelet-config-q1',
        prompt:
          'config.yaml sets one value, but the kubelet clearly runs with another. Where is the most reliable place to see what it uses?',
        options: [
          {
            id: 'a',
            label: 'The kubelet-config ConfigMap in kube-system.',
            correct: false,
            explanation: 'The ConfigMap is kubeadm’s source for config.yaml; it does not include drop-ins or flags.',
          },
          {
            id: 'b',
            label: 'The configz endpoint through /api/v1/nodes/<node>/proxy/configz.',
            correct: true,
            explanation: 'Correct. configz reports the merged configuration of the running kubelet, after files, drop-ins and flags.',
          },
          {
            id: 'c',
            label: 'kubectl describe node, which lists every kubelet setting.',
            correct: false,
            explanation: 'describe node shows status, capacity, taints and events, not the kubelet configuration.',
          },
        ],
      },
    ],
    parentAnchor: KUBELET.anchor,
    parentSectionTitle: KUBELET.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Set Kubelet Parameters Via A Configuration File',
        url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/',
      },
    ],
  },
  {
    id: 'cka-5-4-pressure-eviction-order',
    number: 7,
    title: 'Pressure Taints and Who the kubelet Evicts',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'MemoryPressure, DiskPressure and PIDPressure do not flip Ready. The node can stay Ready while the control plane adds a matching NoSchedule taint and the kubelet reclaims resources: for disk it first garbage-collects dead containers and unused images. If that is not enough it evicts pods, ranking them by whether usage exceeds requests, then by Priority, then by how far usage exceeds requests. QoS class is not the ranking key, but it predicts it: BestEffort pods have no requests, so they go first. These evictions ignore PodDisruptionBudgets, and at a hard threshold use a 0-second grace period.',
    workedExample: {
      title: 'Pressure without NotReady',
      language: 'bash',
      code: [
        "kubectl get node worker-2 -o jsonpath='{range .status.conditions[*]}{.type}={.status}{\"\\n\"}{end}'",
        '# MemoryPressure=True',
        '# Ready=True   (illustrative)',
        "kubectl get node worker-2 -o jsonpath='{.spec.taints}'",
        '# [{"effect":"NoSchedule","key":"node.kubernetes.io/memory-pressure"}]',
      ].join('\n'),
      takeaway:
        'A Ready node can still keep new pods without a matching toleration off with a pressure taint, and evict running ones; read the pressure conditions and taints, not only the STATUS column.',
    },
    checks: [
      {
        id: 'cka-5-4-pressure-eviction-order-q1',
        prompt:
          'Under memory pressure, which pod is the kubelet most likely to evict first?',
        options: [
          {
            id: 'a',
            label: 'A Guaranteed pod using its full request, because it holds the most memory.',
            correct: false,
            explanation: 'Pods whose usage stays within their requests are evicted last, ordered by Priority.',
          },
          {
            id: 'b',
            label: 'A BestEffort pod, because any usage exceeds its zero requests.',
            correct: true,
            explanation:
              'Correct. Usage above requests comes first, then Priority and how far usage exceeds requests; BestEffort has no requests at all.',
          },
          {
            id: 'c',
            label: 'Whichever pod has the strictest PodDisruptionBudget, which the kubelet must honor.',
            correct: false,
            explanation: 'Node-pressure eviction does not respect PodDisruptionBudgets.',
          },
        ],
      },
    ],
    parentAnchor: PRESSURE.anchor,
    parentSectionTitle: PRESSURE.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [NODE_PRESSURE_SOURCE, TAINTS_SOURCE],
  },
  {
    id: 'cka-5-4-eviction-hard-override',
    number: 8,
    title: 'One evictionHard Line Can Disable the Rest',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The kubelet’s default hard thresholds on Linux are memory.available<100Mi, nodefs.available<10%, imagefs.available<15%, nodefs.inodesFree<5% and imagefs.inodesFree<5%. They apply only while you set none of them. Set any one evictionHard signal and every signal you left out becomes zero, which disables it, unless you list them all or set mergeDefaultEvictionSettings: true (default false). kind shows the effect: it lists three disk signals at 0%, so its nodes have no memory.available threshold either. Confirm the result in configz.',
    workedExample: {
      title: 'A partial override and its fix',
      language: 'yaml',
      code: [
        '# Risky: only memory is protected now; the disk signals are zero.',
        'evictionHard:',
        '  memory.available: "500Mi"',
        '',
        '# Safer: keep the other defaults by merging them in.',
        'mergeDefaultEvictionSettings: true',
        'evictionHard:',
        '  memory.available: "500Mi"',
      ].join('\n'),
      takeaway: 'After changing thresholds, read evictionHard back from configz instead of trusting the file.',
    },
    checks: [
      {
        id: 'cka-5-4-eviction-hard-override-q1',
        prompt:
          'A kubelet config sets only evictionHard memory.available: "500Mi". Weeks later the disk fills with no DiskPressure. Why?',
        options: [
          {
            id: 'a',
            label: 'The unlisted disk signals were set to zero, so no disk threshold exists.',
            correct: true,
            explanation:
              'Correct. Without mergeDefaultEvictionSettings: true, a partial evictionHard zeroes every default signal it does not list.',
          },
          {
            id: 'b',
            label: 'DiskPressure is only evaluated after a kubelet restart.',
            correct: false,
            explanation: 'The kubelet evaluates thresholds continuously, every housekeeping interval.',
          },
          {
            id: 'c',
            label: 'Disk thresholds must be set as command-line flags.',
            correct: false,
            explanation: 'The configuration file is the supported place for evictionHard; flags are not required.',
          },
        ],
      },
    ],
    parentAnchor: PRESSURE.anchor,
    parentSectionTitle: PRESSURE.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [NODE_PRESSURE_SOURCE],
  },
  {
    id: 'cka-5-4-drain-and-shutdown',
    number: 9,
    title: 'Cordon, Drain and the Two Kinds of Shutdown',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'cordon only sets spec.unschedulable; existing pods stay. drain cordons, then evicts pods through the Eviction API, honoring PodDisruptionBudgets, and needs --ignore-daemonsets and --delete-emptydir-data to proceed past DaemonSet pods and emptyDir data. For a reboot, graceful node shutdown lets the kubelet terminate pods first, but it is inactive until shutdownGracePeriod and shutdownGracePeriodCriticalPods are set, because both default to zero. When a node dies without warning, StatefulSet pods stay Terminating; after confirming it is powered off, the node.kubernetes.io/out-of-service taint force-deletes them and detaches their volumes. Remove it yourself afterwards.',
    workedExample: {
      title: 'Planned maintenance',
      language: 'bash',
      code: [
        'kubectl drain worker-2 --ignore-daemonsets --delete-emptydir-data',
        '# patch and reboot, then validate:',
        'kubectl get node worker-2',
        'kubectl uncordon worker-2',
      ].join('\n'),
      takeaway:
        'Use drain for evacuation, cordon only to stop new placement, and the out-of-service taint only for a node you have confirmed is off.',
    },
    checks: [
      {
        id: 'cka-5-4-drain-and-shutdown-q1',
        prompt: 'You cordon a worker and reboot it immediately. What happened to its pods before the reboot?',
        options: [
          {
            id: 'a',
            label: 'They were evicted gracefully, because cordon implies drain.',
            correct: false,
            explanation: 'cordon only blocks new scheduling; drain is the command that evicts.',
          },
          {
            id: 'b',
            label: 'Nothing moved them; unless graceful node shutdown was configured, they were killed by the reboot.',
            correct: true,
            explanation:
              'Correct. Cordon leaves pods in place, and graceful node shutdown does nothing while its grace periods are zero.',
          },
          {
            id: 'c',
            label: 'The out-of-service taint was added automatically.',
            correct: false,
            explanation: 'The out-of-service taint is only ever added by an operator, after confirming the node is shut down.',
          },
        ],
      },
    ],
    parentAnchor: RECOVERY.anchor,
    parentSectionTitle: RECOVERY.title,
    labId: CKA_5_4_LAB_ID,
    labUrl: CKA_5_4_LAB_URL,
    sources: [
      { title: 'Kubernetes Docs: Node Shutdowns', url: 'https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/' },
      { title: 'Kubernetes Docs: Safely Drain a Node', url: 'https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/' },
    ],
  },
];

export const CKA_MODULE_5_4_PACK: DailyPack = {
  id: 'cka-module-5.4',
  title: 'CKA Worker Node Failures',
  subtitle:
    'Nine 3–5 minute units from CKA Module 5.4 — Ready conditions, heartbeats, taint timing, kubelet and runtime faults, pressure eviction and safe maintenance.',
  parentModulePath: CKA_5_4_PARENT_MODULE_PATH,
  parentModuleTitle: CKA_5_4_PARENT_MODULE_TITLE,
  labId: CKA_5_4_LAB_ID,
  labUrl: CKA_5_4_LAB_URL,
  units: CKA_MODULE_5_4_UNITS,
};
