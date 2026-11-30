/**
 * Daily Dojo pack: eight units derived from CKA Module 1.1 (Control Plane Deep-Dive), renewed for
 * Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_1_1_PARENT_PATH = '/k8s/cka/part1-cluster-architecture/module-1.1-control-plane/';
export const CKA_MODULE_1_1_PARENT_TITLE = 'Module 1.1: Control Plane Deep-Dive';
export const CKA_MODULE_1_1_LAB_ID = 'cka-1.1-control-plane';
export const CKA_MODULE_1_1_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-1.1-control-plane';

const COMPONENTS = {
  title: 'Kubernetes Docs: Kubernetes Components',
  url: 'https://kubernetes.io/docs/concepts/overview/components/',
};
const CONTROL_PLANE_COMMUNICATION = {
  title: 'Kubernetes Docs: Communication between Nodes and the Control Plane',
  url: 'https://kubernetes.io/docs/concepts/architecture/control-plane-node-communication/',
};
const HEALTH_CHECKS = {
  title: 'Kubernetes Docs: Kubernetes API health endpoints',
  url: 'https://kubernetes.io/docs/reference/using-api/health-checks/',
};
const OPERATING_ETCD = {
  title: 'Kubernetes Docs: Operating etcd clusters for Kubernetes',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
};
const KUBE_SCHEDULER = {
  title: 'Kubernetes Docs: Kubernetes Scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};
const LEASES = {
  title: 'Kubernetes Docs: Leases',
  url: 'https://kubernetes.io/docs/concepts/architecture/leases/',
};
const STATIC_PODS = {
  title: 'Kubernetes Docs: Create static Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/',
};
const CONTROLLERS = {
  title: 'Kubernetes Docs: Controllers',
  url: 'https://kubernetes.io/docs/concepts/architecture/controller/',
};

export const CKA_MODULE_1_1_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-1-1-component-map',
    number: 1,
    title: 'Who Runs Where in the Control Plane',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The control plane decides and records; nodes execute. kube-apiserver is the front door for every request, etcd stores the cluster state, kube-scheduler picks a node for each unscheduled Pod, and kube-controller-manager runs the reconciliation loops. cloud-controller-manager is optional and only exists with a cloud provider integration, so a kubeadm or kind cluster usually has none. On every node, the kubelet runs Pods through the container runtime, and kube-proxy, also optional because some network plugins replace it, programs Service rules. On a kubeadm cluster the four control plane components run as static Pods from files on the control plane node, while the kubelet and the runtime are systemd services, not Pods. That split tells you where to look: the API shows Pods, but a kubelet or runtime failure is read with systemctl and journalctl on the node.',
    workedExample: {
      title: 'Two views of the same components',
      language: 'bash',
      code: [
        '# Through the API: static control plane Pods end with the node name.',
        'kubectl -n kube-system get pods -o wide',
        '# On the control plane node: the files and services behind them.',
        'sudo ls /etc/kubernetes/manifests/',
        'sudo systemctl is-active kubelet containerd',
      ].join('\n'),
      takeaway:
        'Four manifest files, four node-suffixed Pods. The kubelet and containerd never appear as Pods, so the API cannot show you their failures.',
    },
    checks: [
      {
        id: 'cka-1-1-component-map-q1',
        prompt: 'On a kubeadm cluster, where do you check whether the kubelet itself is running?',
        options: [
          {
            id: 'a',
            label: 'kubectl -n kube-system get pods, looking for a kubelet Pod.',
            correct: false,
            explanation: 'There is no kubelet Pod. The kubelet is the agent that runs Pods, so it runs as a service on the node.',
          },
          {
            id: 'b',
            label: 'On the node, with systemctl status kubelet and journalctl -u kubelet.',
            correct: true,
            explanation: 'Correct. The kubelet is a systemd service on each node, and its journal holds its errors.',
          },
          {
            id: 'c',
            label: 'In the kube-controller-manager logs.',
            correct: false,
            explanation: 'The controller manager reacts to node status but does not run or log the kubelet process.',
          },
        ],
      },
    ],
    parentAnchor: 'control-plane-map-and-request-path',
    parentSectionTitle: 'Control Plane Map and Request Path',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [COMPONENTS],
  },
  {
    id: 'cka-1-1-request-path',
    number: 2,
    title: 'Accepted Is Not Running',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Every kubectl command is an HTTP request to the API server. The API server authenticates the caller, authorizes the action, runs admission, validates the object, and stores it in etcd. The API server is the only component that writes Kubernetes objects to etcd; the scheduler, controllers and kubelets all read and write through it. When kubectl prints "created", only that first step has happened: the object exists as desired state. Controllers still have to create child objects, the scheduler still has to bind each Pod to a node, and the kubelet on that node still has to start the containers. That gap between accepted and running is where most control plane troubleshooting lives, so read each later step as a separate transition with its own owner.',
    workedExample: {
      title: 'Follow one Deployment down the chain',
      language: 'bash',
      code: [
        'kubectl create deployment web --image=nginx:1.30 --replicas=2',
        'kubectl get deployment web        # stored: API server and etcd did their part',
        'kubectl get replicasets -l app=web  # created by the Deployment controller',
        'kubectl get pods -l app=web -o wide  # NODE set by the scheduler, Running via kubelet',
      ].join('\n'),
      takeaway: 'Each command proves one transition. The first one that comes back empty names the component to inspect.',
    },
    checks: [
      {
        id: 'cka-1-1-request-path-q1',
        prompt: 'kubectl run test --image=nginx:1.30 returns "pod/test created". What does that prove?',
        options: [
          {
            id: 'a',
            label: 'The container is running on a node.',
            correct: false,
            explanation: 'Nothing has been scheduled or started yet. Created means accepted and stored, not running.',
          },
          {
            id: 'b',
            label: 'The request passed authentication, authorization, admission and validation, and the Pod was stored.',
            correct: true,
            explanation: 'Correct. Scheduling and container start are later transitions owned by other components.',
          },
          {
            id: 'c',
            label: 'The scheduler has chosen a node for the Pod.',
            correct: false,
            explanation: 'The scheduler acts after the Pod is stored; check spec.nodeName to see whether it has.',
          },
        ],
      },
    ],
    parentAnchor: 'control-plane-map-and-request-path',
    parentSectionTitle: 'Control Plane Map and Request Path',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [COMPONENTS, CONTROL_PLANE_COMMUNICATION],
  },
  {
    id: 'cka-1-1-health-endpoints',
    number: 3,
    title: 'Read livez and readyz, Not componentstatuses',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The API server publishes /livez (should this process be restarted?) and /readyz (is it ready to accept traffic?). Add ?verbose to see one line per check, such as [+]ping ok and [+]etcd ok, ending with "readyz check passed". A failing check prints as [-]<name> failed and the request returns HTTP 500, so the failing check name is your best clue. You can also ask for one check, such as /readyz/etcd. Two older signals still answer in Kubernetes 1.37 but are deprecated: /healthz since v1.16, and kubectl get componentstatuses since v1.19, which prints a deprecation warning. Component status probes the scheduler and controller manager only on 127.0.0.1 at their default ports, so it can call healthy components unhealthy on clusters laid out differently. Treat it as a hint, never as proof.',
    workedExample: {
      title: 'Ask the API server, then one check',
      language: 'bash',
      code: [
        "kubectl get --raw='/readyz?verbose' | tail -n 3",
        "kubectl get --raw='/readyz/etcd'",
        '# On the control plane node, without credentials:',
        'curl -k https://localhost:6443/livez',
      ].join('\n'),
      takeaway: 'Machines should read the HTTP status code; humans read the verbose list to find which check failed.',
    },
    checks: [
      {
        id: 'cka-1-1-health-endpoints-q1',
        prompt: 'Which command gives you the most precise view of why the API server is not ready?',
        options: [
          {
            id: 'a',
            label: 'kubectl get componentstatuses',
            correct: false,
            explanation: 'It is deprecated, aggregates other components, and can misreport where they run elsewhere.',
          },
          {
            id: 'b',
            label: "kubectl get --raw='/healthz'",
            correct: false,
            explanation: '/healthz is deprecated since v1.16 and without verbose returns only an overall result.',
          },
          {
            id: 'c',
            label: "kubectl get --raw='/readyz?verbose'",
            correct: true,
            explanation: 'Correct. It lists every readiness check by name, so you can see which one failed.',
          },
        ],
      },
    ],
    parentAnchor: 'api-server-and-etcd-front-door-and-source-of-truth',
    parentSectionTitle: 'API Server and etcd: Front Door and Source of Truth',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [HEALTH_CHECKS],
  },
  {
    id: 'cka-1-1-etcd-checks',
    number: 4,
    title: 'Check etcd Directly',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'etcd is the cluster record, so slow etcd makes many unrelated kubectl commands slow together. Objects are stored under keys like /registry/pods/<namespace>/<name>, but not every prefix is the resource name: Services live under /registry/services/specs. Values are mostly binary protobuf, and Secrets are unencrypted there unless encryption at rest is configured. etcd runs Raft and needs a majority: three members tolerate one failure, five tolerate two. To check it without the API server, run etcdctl on a kubeadm control plane node with kubeadm\'s certificates. kubeadm 1.37 deploys etcd 3.7.0, and you no longer need the ETCDCTL_API=3 prefix from older guides: v3 has been the default since etcd 3.4, and etcdctl 3.6 and later only log the variable as unrecognized. Without etcdctl, kubeadm\'s probes use etcd\'s plain-HTTP health listener on 127.0.0.1:2381.',
    workedExample: {
      title: 'etcd health, bypassing the API server',
      language: 'bash',
      code: [
        'sudo etcdctl endpoint health \\',
        '  --endpoints=https://127.0.0.1:2379 \\',
        '  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\',
        '  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \\',
        '  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key',
        'curl -s http://127.0.0.1:2381/readyz   # prints ok',
      ].join('\n'),
      takeaway: 'A wrong certificate path fails like an outage. Read the whole error before blaming etcd.',
    },
    checks: [
      {
        id: 'cka-1-1-etcd-checks-q1',
        prompt: 'A five-member etcd cluster loses two members. What happens?',
        options: [
          {
            id: 'a',
            label: 'It keeps quorum, because three of five members are still a majority.',
            correct: true,
            explanation: 'Correct. Five members tolerate two failures; a third failure would lose the majority.',
          },
          {
            id: 'b',
            label: 'It loses quorum, because any member loss stops writes.',
            correct: false,
            explanation: 'Raft needs a majority, not every member. Three of five is still a majority.',
          },
          {
            id: 'c',
            label: 'It becomes read-only until you add a sixth member.',
            correct: false,
            explanation: 'An even member count does not add failure tolerance, and quorum is not lost here.',
          },
        ],
      },
    ],
    parentAnchor: 'api-server-and-etcd-front-door-and-source-of-truth',
    parentSectionTitle: 'API Server and etcd: Front Door and Source of Truth',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [OPERATING_ETCD],
  },
  {
    id: 'cka-1-1-scheduler-signals',
    number: 5,
    title: 'Pending With and Without Events',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The scheduler watches for Pods with no spec.nodeName, filters out nodes that cannot run them, scores the rest, and binds the Pod to the winner. A Pending Pod therefore has two very different stories. If kubectl describe pod shows a FailedScheduling event such as "0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 node(s) didn\'t match Pod\'s node affinity/selector", the scheduler is working and correctly refusing an impossible placement. Fix the request, taints, labels or capacity; restarting the scheduler changes nothing. In Kubernetes 1.37 the taint reason does not name the taint, so read node taints next. If the Pod has no nodeName and no scheduling event at all, nothing has tried to place it, which points at the scheduler itself: check its static Pod, its manifest and its Lease.',
    workedExample: {
      title: 'Which Pending is this?',
      language: 'bash',
      code: [
        "kubectl get pod web-0 -o jsonpath='{.spec.nodeName}{\"\\n\"}'",
        'kubectl get events --field-selector involvedObject.name=web-0',
        'kubectl -n kube-system get pods -l component=kube-scheduler',
      ].join('\n'),
      takeaway: 'A FailedScheduling event means the scheduler is alive. Silence plus no scheduler Pod means it is gone.',
    },
    checks: [
      {
        id: 'cka-1-1-scheduler-signals-q1',
        prompt: 'New Pods stay Pending with no nodeName, and their Events list is empty. What is the best next check?',
        options: [
          {
            id: 'a',
            label: 'Add CPU to the nodes, because Pending means insufficient resources.',
            correct: false,
            explanation: 'Insufficient resources produce a FailedScheduling event. No event means nothing tried to schedule.',
          },
          {
            id: 'b',
            label: 'Check that the scheduler Pod exists and that kube-scheduler.yaml is in /etc/kubernetes/manifests.',
            correct: true,
            explanation: 'Correct. Silence points at a missing or non-leading scheduler, not at placement rules.',
          },
          {
            id: 'c',
            label: 'Restart the kubelet on every worker node.',
            correct: false,
            explanation: 'The kubelet acts only after a Pod is bound to its node, which has not happened.',
          },
        ],
      },
    ],
    parentAnchor: 'scheduler-controllers-and-node-agents',
    parentSectionTitle: 'Scheduler, Controllers, and Node Agents',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [KUBE_SCHEDULER],
  },
  {
    id: 'cka-1-1-leader-leases',
    number: 6,
    title: 'Leader Election Lives in Leases',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'In a highly available control plane several schedulers and controller managers can run, but only the leader does the work. The leader is whichever instance holds the component\'s Lease in kube-system: kube-scheduler and kube-controller-manager. holderIdentity names the current leader and renewTime shows its last renewal, which it repeats every few seconds. A Running Pod is not proof of leadership; a renewTime that has stopped moving means nobody is leading, and objects pile up without progress. Older guides read leadership from an Endpoints or ConfigMap annotation. Those lock types are removed, and in Kubernetes 1.37 the only supported lock is leases. kubeadm starts both components with --leader-elect=true, so even a single control plane node has these Leases. Coordinated leader election exists in 1.37 too, but it is a beta feature that is off by default.',
    workedExample: {
      title: 'Who leads, and is it still renewing?',
      language: 'bash',
      code: [
        'kubectl -n kube-system get lease kube-scheduler kube-controller-manager',
        "kubectl -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}{\"  \"}{.spec.renewTime}{\"\\n\"}'",
        'date -u +%Y-%m-%dT%H:%M:%SZ',
      ].join('\n'),
      takeaway: 'Compare renewTime with the current time. A fresh renewal proves a leader is active right now.',
    },
    checks: [
      {
        id: 'cka-1-1-leader-leases-q1',
        prompt: 'A runbook says to check scheduler leadership with kubectl get endpoints kube-scheduler. What should you run on a 1.37 cluster?',
        options: [
          {
            id: 'a',
            label: 'kubectl -n kube-system get lease kube-scheduler',
            correct: true,
            explanation: 'Correct. Leader election uses Lease objects; the Endpoints lock type has been removed.',
          },
          {
            id: 'b',
            label: 'The same Endpoints command, because it still holds the leader annotation.',
            correct: false,
            explanation: 'The Endpoints lock is removed from client-go; the scheduler no longer writes leadership there.',
          },
          {
            id: 'c',
            label: 'kubectl get componentstatuses, which shows the leader.',
            correct: false,
            explanation: 'Component status reports a health probe result, not which instance holds leadership.',
          },
        ],
      },
    ],
    parentAnchor: 'scheduler-controllers-and-node-agents',
    parentSectionTitle: 'Scheduler, Controllers, and Node Agents',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [LEASES],
  },
  {
    id: 'cka-1-1-static-pods',
    number: 7,
    title: 'Static Pods Live in Files',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'On a kubeadm control plane node, the kubelet runs the API server, scheduler, controller manager and etcd from files in /etc/kubernetes/manifests, its staticPodPath. It watches the directory and also re-reads it every 20 seconds by default. Each static Pod gets a mirror Pod in the API, named with the node suffix and annotated kubernetes.io/config.mirror. Deleting the mirror Pod neither stops nor restarts the component; the kubelet keeps running it from the file and recreates the mirror. Moving a manifest out stops the component, and moving it back starts it again: that is also the documented way to restart one static Pod. Restarting the kubelet does not restart them, because the runtime keeps the containers. One trap: the kubelet loads every file whose name does not start with a dot, so a kube-scheduler.yaml.bak left in the directory is loaded too.',
    workedExample: {
      title: 'Restart the scheduler the documented way',
      language: 'bash',
      code: [
        'sudo mkdir -p /etc/kubernetes/backup',
        'sudo mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/backup/',
        'while sudo crictl ps --name kube-scheduler -q | grep -q .; do sleep 2; done',
        'sudo mv /etc/kubernetes/backup/kube-scheduler.yaml /etc/kubernetes/manifests/',
        'sudo crictl ps --name kube-scheduler   # a new container ID',
      ].join('\n'),
      takeaway: 'The backup directory sits outside the manifest directory, so the kubelet never loads the copy.',
    },
    checks: [
      {
        id: 'cka-1-1-static-pods-q1',
        prompt: 'You fixed a flag in kube-scheduler.yaml but saved the old copy as kube-scheduler.yaml.bak in the same directory. The old behaviour persists. Why?',
        options: [
          {
            id: 'a',
            label: 'The kubelet loads every non-dot file there, so the outdated copy is loaded too.',
            correct: true,
            explanation: 'Correct. The extension does not hide it. Move backups outside /etc/kubernetes/manifests.',
          },
          {
            id: 'b',
            label: 'You must delete the mirror Pod with kubectl to apply the change.',
            correct: false,
            explanation: 'Deleting the mirror Pod does not restart the static Pod; the file is what the kubelet runs.',
          },
          {
            id: 'c',
            label: 'Static Pods only reload when the node reboots.',
            correct: false,
            explanation: 'The kubelet watches the directory and re-reads it at least every 20 seconds by default.',
          },
        ],
      },
    ],
    parentAnchor: 'end-to-end-deployment-walkthrough-and-recovery',
    parentSectionTitle: 'End-to-End Deployment Walkthrough and Recovery',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [STATIC_PODS],
  },
  {
    id: 'cka-1-1-failed-transition',
    number: 8,
    title: 'Name the First Missing Object',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Diagnose a broad symptom by finding the first object that should exist and does not. No Deployment after kubectl create means the request path failed: API server, authorization, admission or etcd. A Deployment with no ReplicaSet means the Deployment controller, inside kube-controller-manager, has not acted. A ReplicaSet with no Pods points at the ReplicaSet controller or its selector. Pods with no nodeName point at scheduling. Pods with a nodeName that never start point at the kubelet, the image pull or the runtime on that node. When the controller manager is down, existing containers keep running, because the kubelet and runtime manage them locally, but scaling, rollouts and replacements freeze. When it returns, it reconciles whatever desired state is stored, without anyone re-applying it. Write a suspected owner and one check that could prove you wrong.',
    workedExample: {
      title: 'Controller manager gone: what exists?',
      language: 'bash',
      code: [
        'kubectl create deployment drill --image=nginx:1.30 --replicas=2',
        'kubectl get deployment drill        # READY 0/2',
        'kubectl get replicasets,pods -l app=drill   # No resources found',
        'kubectl -n kube-system get pods -l component=kube-controller-manager',
      ].join('\n'),
      takeaway: 'The Deployment is stored, but nothing created its ReplicaSet. That missing child names the owner.',
    },
    checks: [
      {
        id: 'cka-1-1-failed-transition-q1',
        prompt: 'A Deployment exists, but no ReplicaSet appears after a minute. Which component do you inspect first?',
        options: [
          {
            id: 'a',
            label: 'kube-scheduler, because no Pods were created.',
            correct: false,
            explanation: 'There are no Pods to schedule yet, so the scheduler has not had a chance to matter.',
          },
          {
            id: 'b',
            label: 'kube-controller-manager, which runs the Deployment controller.',
            correct: true,
            explanation: 'Correct. The Deployment controller creates the ReplicaSet; check its Pod, logs and Lease.',
          },
          {
            id: 'c',
            label: 'The kubelet on each node.',
            correct: false,
            explanation: 'The kubelet acts only on Pods bound to its node, several transitions later.',
          },
        ],
      },
    ],
    parentAnchor: 'reading-control-plane-symptoms-like-a-chain',
    parentSectionTitle: 'Reading Control Plane Symptoms Like a Chain',
    labId: CKA_MODULE_1_1_LAB_ID,
    labUrl: CKA_MODULE_1_1_LAB_URL,
    sources: [CONTROLLERS],
  },
];

export const CKA_MODULE_1_1_PACK: DailyPack = {
  id: 'cka-module-1.1',
  title: 'CKA Control Plane Deep-Dive',
  subtitle:
    'Eight 3–5 minute units from CKA Module 1.1 — components, the request path, health endpoints, etcd, scheduling signals, Leases and static Pods.',
  parentModulePath: CKA_MODULE_1_1_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_1_1_PARENT_TITLE,
  labId: CKA_MODULE_1_1_LAB_ID,
  labUrl: CKA_MODULE_1_1_LAB_URL,
  units: CKA_MODULE_1_1_UNITS,
};
