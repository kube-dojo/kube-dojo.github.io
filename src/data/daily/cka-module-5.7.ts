/**
 * Daily Dojo pack: seven units derived from CKA Module 5.7 (Logging & Monitoring),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'cka-5.7-logging-monitoring';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-5.7-logging-monitoring';

const LOGGING = {
  title: 'Kubernetes Docs: Logging Architecture',
  url: 'https://kubernetes.io/docs/concepts/cluster-administration/logging/',
};
const KUBECTL_LOGS = {
  title: 'Kubernetes Docs: kubectl logs',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/',
};
const EVENTS_API = {
  title: 'Kubernetes Docs: Event API',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/',
};
const DEBUG_PODS = {
  title: 'Kubernetes Docs: Debug Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/',
};
const METRICS_PIPELINE = {
  title: 'Kubernetes Docs: Resource Metrics Pipeline',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/',
};
const KUBECTL_TOP = {
  title: 'Kubernetes Docs: kubectl top',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_top/',
};
const SYSTEM_LOGS = {
  title: 'Kubernetes Docs: System Logs',
  url: 'https://kubernetes.io/docs/concepts/cluster-administration/system-logs/',
};
const KUBELET_CONFIG = {
  title: 'Kubernetes Docs: Kubelet Configuration (v1beta1)',
  url: 'https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/',
};
const CRICTL = {
  title: 'Kubernetes Docs: Debugging Kubernetes Nodes with crictl',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-5-7-current-previous-containers',
    number: 1,
    title: 'Current, Previous, and Multi-Container Logs',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Logs belong to container instances, not a Pod as a merged stream. Without -c, kubectl logs reads the container named by the kubectl.kubernetes.io/default-container annotation or else the first container in the spec. In CrashLoopBackOff, the active instance may only show a startup banner, so --previous reads the last terminated instance. Bare kubectl logs deployment/<name> reads one representative Pod unless you add --all-pods=true.',
    workedExample: {
      title: 'Target the right container and instance',
      language: 'bash',
      code: [
        'kubectl get pod api -o jsonpath=\'{.spec.containers[*].name}\'',
        'kubectl logs api -c app --previous',
        'kubectl logs deployment/api --all-pods=true --prefix',
      ].join('\n'),
      takeaway:
        'Pick the exact container (-c) and instance (--previous) before concluding that an application logged no error.',
    },
    checks: [
      {
        id: 'cka-5-7-current-previous-containers-q1',
        prompt: 'A two-container Pod is in CrashLoopBackOff and kubectl logs <pod> shows only a startup banner from the first container. What should you run next?',
        options: [
          {
            id: 'a',
            label: 'List the containers, then run kubectl logs <pod> -c <container> --previous on the crashing container.',
            correct: true,
            explanation: 'Correct. --previous inspects the last terminated container instance, and -c selects the exact container.',
          },
          {
            id: 'b',
            label: 'Run kubectl logs <pod> -f until the current container prints a stack trace.',
            correct: false,
            explanation: 'Following the default container can miss both the crashing sidecar and the terminated instance.',
          },
        ],
      },
    ],
    parentAnchor: 'container-logs-current-previous-and-multi-container-evidence',
    parentSectionTitle: 'Container Logs: Current, Previous, and Multi-Container Evidence',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [LOGGING, KUBECTL_LOGS],
  },
  {
    id: 'cka-5-7-sidecar-file-logging',
    number: 2,
    title: 'Bridge File-Based Logs With a Sidecar',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Kubelet captures container stdout and stderr automatically, not arbitrary files written inside a container filesystem. When a legacy process writes only to /var/log/app.log, kubectl logs on that container stays silent. The compatibility pattern shares an emptyDir volume between the app and a sidecar container that tails the log file to its own stdout so kubectl logs <pod> -c <sidecar> can read it.',
    workedExample: {
      title: 'Tail a shared emptyDir log file to stdout',
      language: 'yaml',
      code: [
        'containers:',
        '- name: main-app',
        '  volumeMounts: [{ name: shared-logs, mountPath: /var/log }]',
        '- name: log-tailer',
        '  image: busybox:1.36',
        '  command: ["/bin/sh", "-c", "touch /var/log/app.log 2>/dev/null; tail -n+1 -F /var/log/app.log"]',
        '  volumeMounts: [{ name: shared-logs, mountPath: /var/log }]',
      ].join('\n'),
      takeaway:
        'A sidecar bridges file-only apps into kubelet logging, but emptyDir is node-local and ephemeral, so prefer direct stdout when you own the app.',
    },
    checks: [
      {
        id: 'cka-5-7-sidecar-file-logging-q1',
        prompt: 'A legacy Pod writes errors to /var/log/app.log and nothing to stdout. Why does kubectl logs <pod> -c main-app return empty output?',
        options: [
          {
            id: 'a',
            label: 'Kubelet only captures container stdout and stderr, not arbitrary files inside the container.',
            correct: true,
            explanation: 'Correct. A shared volume and streaming sidecar expose that file to stdout for kubectl logs.',
          },
          {
            id: 'b',
            label: 'Because /var/log files are exposed through kubectl get events instead of kubectl logs.',
            correct: false,
            explanation: 'Kubernetes Events record control-plane and kubelet lifecycle signals, not application log files.',
          },
        ],
      },
    ],
    parentAnchor: 'container-logs-current-previous-and-multi-container-evidence',
    parentSectionTitle: 'Container Logs: Current, Previous, and Multi-Container Evidence',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [LOGGING],
  },
  {
    id: 'cka-5-7-events-and-retention',
    number: 3,
    title: 'Short-Lived Events and Sandbox Conditions',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Events record what the scheduler, kubelet, controllers, and API server observed from outside the process—making them the primary evidence for Pending Pods, image pulls, volume mounts, probes, and evictions. Their default API-server TTL is one hour (--event-ttl), so absence of Events for a two-day-old failure does not prove nothing happened. For Pods stuck in ContainerCreating, inspect the PodReadyToStartContainers condition (Stable in Kubernetes 1.37) inside kubectl describe pod.',
    workedExample: {
      title: 'Sort recent Warning Events and inspect conditions',
      language: 'bash',
      code: [
        'kubectl get events --sort-by=\'.lastTimestamp\' --field-selector type=Warning',
        'kubectl describe pod web',
      ].join('\n'),
      takeaway:
        'Events explain lifecycle failures before a container ever starts, but they expire after roughly an hour unless exported.',
    },
    checks: [
      {
        id: 'cka-5-7-events-and-retention-q1',
        prompt: 'A Job failed two days ago and kubectl get events shows nothing for it. What is the most accurate conclusion?',
        options: [
          {
            id: 'a',
            label: 'The original Events likely expired past the default 1-hour API-server event TTL.',
            correct: true,
            explanation: 'Correct. Events are short-lived clues, not a permanent audit log.',
          },
          {
            id: 'b',
            label: 'Kubernetes emitted no scheduling or container warnings when the Job failed.',
            correct: false,
            explanation: 'Missing Events after two days reflect garbage collection, not proof of an event-free run.',
          },
        ],
      },
    ],
    parentAnchor: 'kubernetes-events-short-lived-clues-from-the-control-plane',
    parentSectionTitle: 'Kubernetes Events: Short-Lived Clues from the Control Plane',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [EVENTS_API, DEBUG_PODS],
  },
  {
    id: 'cka-5-7-metrics-top-pipeline',
    number: 4,
    title: 'Resource Metrics, Metrics Server, and kubectl top',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'kubectl top queries the metrics.k8s.io aggregated API (Stable v1 in Kubernetes 1.37; v1beta1 remains supported), served by Metrics Server scraping each kubelet /metrics/resource endpoint. If kubectl top fails, check the Metrics Server Pod and APIService registration before blaming workloads. Starting in kubectl v1.37, kubectl top pods --field-selector spec.nodeName=<node> isolates heavy Pods on a pressured node, and requires core pods list RBAC in the requested scope. Compare usage to requests and limits: hitting CPU limits throttles, while exceeding memory limits can trigger OOMKilled.',
    workedExample: {
      title: 'Verify Metrics Server and isolate a pressured node',
      language: 'bash',
      code: [
        'kubectl get apiservices | grep metrics',
        'kubectl -n kube-system get pods | grep metrics-server',
        'kubectl top pods -A --field-selector "spec.nodeName=${NODE_NAME}" --sort-by=memory',
      ].join('\n'),
      takeaway:
        'kubectl top gives fast current-state CPU and memory readings for triage, not historical trend graphs.',
    },
    checks: [
      {
        id: 'cka-5-7-metrics-top-pipeline-q1',
        prompt: 'kubectl top nodes fails with "Metrics API not available" while Pods are healthy. What should you inspect first?',
        options: [
          {
            id: 'a',
            label: 'The Metrics Server Pod in kube-system and the metrics.k8s.io APIService registration.',
            correct: true,
            explanation: 'Correct. kubectl top depends on the aggregated metrics API served by Metrics Server.',
          },
          {
            id: 'b',
            label: 'Whether the Pods define memory requests and limits in their manifests.',
            correct: false,
            explanation: 'Missing requests or limits do not disable the metrics.k8s.io API itself.',
          },
        ],
      },
    ],
    parentAnchor: 'resource-metrics-kubectl-top-metrics-server-and-pressure-signals',
    parentSectionTitle: 'Resource Metrics: `kubectl top`, Metrics Server, and Pressure Signals',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [METRICS_PIPELINE, KUBECTL_TOP],
  },
  {
    id: 'cka-5-7-node-log-query',
    number: 5,
    title: 'Query Node Service Logs via Kubelet API',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'NodeLogQuery is GA since Kubernetes 1.36 (feature gate locked true), but service log queries remain opt-in per node in KubeletConfiguration: enableSystemLogHandler defaults to true, while enableSystemLogQuery defaults to false. With enableSystemLogQuery false, /proxy/logs/?query=... ignores query and serves /var/log/ files instead. Calling /api/v1/nodes/<node>/proxy/logs/ requires nodes/proxy RBAC (high privilege—restrict to trusted admins), accepts GET only in 1.37, and supports filter options (tailLines, pattern, sinceTime, untilTime, boot) only on native service loggers like journald, rejecting explicit file queries with options (HTTP 406).',
    workedExample: {
      title: 'Fetch filtered journald logs through the API server proxy',
      language: 'bash',
      code: [
        'kubectl get --raw "/api/v1/nodes/<node-name>/proxy/logs/?query=kubelet"',
        'kubectl get --raw "/api/v1/nodes/<node-name>/proxy/logs/?query=containerd&tailLines=50"',
      ].join('\n'),
      takeaway:
        'Enable enableSystemLogQuery only when needed for debugging, and remember filter parameters require a native service logger such as journald.',
    },
    checks: [
      {
        id: 'cka-5-7-node-log-query-q1',
        prompt: 'A Kubernetes 1.37 node has default KubeletConfiguration, and an admin runs kubectl get --raw "/api/v1/nodes/n1/proxy/logs/?query=kubelet". What happens?',
        options: [
          {
            id: 'a',
            label: 'enableSystemLogQuery defaults to false, so kubelet ignores query and delegates /logs/ to its /var/log/ file server.',
            correct: true,
            explanation: 'Correct. Even though the NodeLogQuery gate is GA and locked true, service queries are opt-in per node.',
          },
          {
            id: 'b',
            label: 'Kubelet automatically streams kubelet journald logs because the feature gate is GA.',
            correct: false,
            explanation: 'The node must also set enableSystemLogQuery: true (with enableSystemLogHandler: true) in KubeletConfiguration.',
          },
        ],
      },
    ],
    parentAnchor: 'querying-node-system-logs-via-the-kubelet-api-nodelogquery',
    parentSectionTitle: 'Querying Node System Logs via the Kubelet API (`NodeLogQuery`)',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SYSTEM_LOGS, KUBELET_CONFIG],
  },
  {
    id: 'cka-5-7-direct-node-and-rotation',
    number: 6,
    title: 'Direct Node Fallback and Log Rotation Limits',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When the API server is unreachable, nodes/proxy is unavailable, or kubelet itself is broken, fall back to direct node access: journalctl -u kubelet or -u containerd for host services, /var/log/containers/ (symlinks to /var/log/pods/) for container log files, and crictl ps -a / crictl logs via CRI. Kubelet rotates container logs locally (defaults: containerLogMaxSize "10Mi", containerLogMaxFiles 5), and kubectl logs --previous returns only the latest log file of the previous terminated instance—not earlier rotated segments.',
    workedExample: {
      title: 'Inspect logs on a node when the API server is down',
      language: 'bash',
      code: [
        'crictl ps -a',
        'crictl logs --tail=50 "${CONTAINER_ID}"',
        'journalctl -u kubelet --since "10 minutes ago"',
      ].join('\n'),
      takeaway:
        'Node-local logs are a bounded buffer for immediate triage and API-down fallback, not durable long-term incident storage.',
    },
    checks: [
      {
        id: 'cka-5-7-direct-node-and-rotation-q1',
        prompt: 'The kube-apiserver static Pod on a control-plane node is crashing, so kubectl logs fails. Where can you read its container logs?',
        options: [
          {
            id: 'a',
            label: 'SSH to the control-plane node and inspect /var/log/containers/ or run crictl ps -a and crictl logs.',
            correct: true,
            explanation: 'Correct. Container runtime logs and node log files remain accessible when the API server is down.',
          },
          {
            id: 'b',
            label: 'Run kubectl get --raw "/api/v1/nodes/<node>/proxy/logs/?query=kube-apiserver".',
            correct: false,
            explanation: 'NodeLogQuery routes through the API server proxy, which is unavailable while the API server is down.',
          },
        ],
      },
    ],
    parentAnchor: 'direct-node-access-and-control-plane-logs',
    parentSectionTitle: 'Direct Node Access and Control Plane Logs',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [LOGGING, CRICTL, KUBELET_CONFIG],
  },
  {
    id: 'cka-5-7-evidence-workflow',
    number: 7,
    title: 'Sequence Events, Logs, and Metrics',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Match your first command to the observable state rather than defaulting to live logs. If a container never started (Pending or ContainerCreating), start with kubectl describe and Warning Events. If it restarted (CrashLoopBackOff), start with kubectl logs --previous and restart reasons. If it is Running and slow without restarts, compare kubectl top CPU/memory against requests, limits, and timestamped logs. Narrow by --since or --timestamps before grepping so you keep failure context.',
    workedExample: {
      title: 'Correlate Event timestamps with container logs',
      language: 'bash',
      code: [
        'kubectl describe pod my-pod | grep -A 20 Events',
        'kubectl get events --field-selector involvedObject.name=my-pod',
        'kubectl logs my-pod --timestamps --since=5m',
      ].join('\n'),
      takeaway:
        'Each layer answers a different question: Events for lifecycle, previous logs for crashes, metrics for pressure, and node journals for host faults.',
    },
    checks: [
      {
        id: 'cka-5-7-evidence-workflow-q1',
        prompt: 'A Pod is Running with zero restarts, users report slow responses, and kubectl top pod shows CPU pinned at its limit. What is the best next step?',
        options: [
          {
            id: 'a',
            label: 'Compare CPU usage against requests and limits for throttling, and correlate with timestamped current logs.',
            correct: true,
            explanation: 'Correct. CPU at limit throttles without killing the container, so previous logs are not the right signal.',
          },
          {
            id: 'b',
            label: 'Run kubectl logs --previous to find the crash stack trace.',
            correct: false,
            explanation: 'With zero restarts there is no previous terminated container instance to inspect.',
          },
        ],
      },
    ],
    parentAnchor: 'correlating-logs-events-and-metrics-into-a-workflow',
    parentSectionTitle: 'Correlating Logs, Events, and Metrics into a Workflow',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEBUG_PODS, KUBECTL_LOGS, METRICS_PIPELINE],
  },
];

export const CKA_MODULE_5_7_PACK: DailyPack = {
  id: 'cka-module-5.7',
  title: 'CKA Logging & Monitoring',
  subtitle: 'Seven 3–5 minute units on container logs, sidecar tailing, Events, Metrics Server, NodeLogQuery, and triage sequencing.',
  parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.7-logging-monitoring/',
  parentModuleTitle: 'Module 5.7: Logging & Monitoring',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
