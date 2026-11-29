/**
 * Daily Dojo — units derived from CKA Module 5.3 (Control Plane Failures), renewed for Kubernetes 1.37.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './cka-module-5.1';

export const CKA_5_3_PARENT_MODULE_PATH = '/k8s/cka/part5-troubleshooting/module-5.3-control-plane/';
export const CKA_5_3_PARENT_MODULE_TITLE = 'Module 5.3: Control Plane Failures';
export const CKA_5_3_LAB_ID = 'cka-5.3-control-plane';
export const CKA_5_3_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-5.3-control-plane';

const STATIC_PODS_SOURCE = {
  title: 'Kubernetes Docs: Create static Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/',
};

export const CKA_MODULE_5_3_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-5-3-dependency-order',
    number: 1,
    title: 'Triage the Control Plane in Dependency Order',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Every client, kubelet and controller talks to etcd only through the API server, so control plane failures look alike from a laptop. Ask questions in dependency order: can the API answer a cheap health request, are new Pods getting a node, are desired objects being reconciled, and is etcd healthy? Each answer tells you which evidence is still worth collecting. A failed API request makes scheduler events useless; a healthy API with unassigned Pods makes them the next stop.',
    workedExample: {
      title: 'The first two questions',
      language: 'bash',
      code: [
        '# 1. Does the API answer, and is it ready?',
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" get --raw=\'/readyz?verbose\'',
        '',
        '# 2. API works: are new Pods still unassigned (Pending with no node)?',
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" get pods -A --field-selector status.phase=Pending,spec.nodeName=',
      ].join('\n'),
      takeaway:
        'A connection or TLS error at step 1 sends you to the control-plane node; a ready API with unassigned Pods sends you to scheduling events. A Pending Pod that already has a node is starting, not waiting for the scheduler.',
    },
    checks: [
      {
        id: 'cka-5-3-dependency-order-q1',
        prompt:
          'kubectl reports "connection refused" for every request, and existing applications still serve traffic. Which next step fits the dependency order?',
        options: [
          {
            id: 'a',
            label: 'Read FailedScheduling events to see why new Pods are stuck.',
            correct: false,
            explanation:
              'Events are read through the API, which is not answering. Scheduler evidence becomes useful only once the API works.',
          },
          {
            id: 'b',
            label: 'Move to the control-plane node and inspect the API server static Pod with crictl and the kubelet journal.',
            correct: true,
            explanation:
              'Correct. When the gateway is down, node-local tools still show whether the kubelet can keep the API server container running and why it fails.',
          },
          {
            id: 'c',
            label: 'Restart every worker node, because running workloads prove the workers are the problem.',
            correct: false,
            explanation:
              'Running workloads show the kubelets are fine without a constant API connection. Restarting workers destroys evidence and fixes nothing in the control plane.',
          },
        ],
      },
    ],
    parentAnchor: 'control-plane-dependency-map',
    parentSectionTitle: 'Control Plane Dependency Map',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Kubernetes API health endpoints',
        url: 'https://kubernetes.io/docs/reference/using-api/health-checks/',
      },
      {
        title: 'Kubernetes Docs: Troubleshooting Clusters',
        url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/',
      },
    ],
  },
  {
    id: 'cka-5-3-static-pod-source',
    number: 2,
    title: 'The Manifest Is the Source, Not the Mirror Pod',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'On a kubeadm control plane, the API server, scheduler, controller manager and etcd are static Pods. The kubelet reads their manifests from its staticPodPath, /etc/kubernetes/manifests by default, and starts them without asking the API. The Pod you see in kube-system is a mirror: a report the kubelet publishes, visible on the API server but not controllable from there. Deleting the mirror does not remove the static Pod, and it reappears. To change a control-plane component, change its file on the node.',
    workedExample: {
      title: 'Comparing the file with its mirror',
      language: 'bash',
      code: [
        '# On the control-plane node: the real instruction.',
        'sudo ls -la /etc/kubernetes/manifests/',
        '',
        '# From the workstation: the mirror the kubelet reports.',
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pods -o wide | grep -E \'apiserver|scheduler|controller|etcd\'',
      ].join('\n'),
      takeaway: 'Mirror Pod names end in the node name, for example kube-scheduler-<node>, and they always follow the file.',
    },
    checks: [
      {
        id: 'cka-5-3-static-pod-source-q1',
        prompt: 'A colleague runs kubectl delete pod -n kube-system kube-scheduler-cp1 to clear a bad scheduler flag. What happens?',
        options: [
          {
            id: 'a',
            label: 'The scheduler is removed until someone recreates it with kubectl apply.',
            correct: false,
            explanation: 'The kubelet, not the API, owns static Pods. The static Pod keeps running from its manifest.',
          },
          {
            id: 'b',
            label: 'The mirror Pod comes back and the scheduler runs with the same flag, because the manifest did not change.',
            correct: true,
            explanation:
              'Correct. Deleting the mirror does not touch the file the kubelet reads, so the same bad flag is still in effect. Fix the manifest instead.',
          },
          {
            id: 'c',
            label: 'The Deployment that owns the scheduler replaces the Pod with a corrected one.',
            correct: false,
            explanation: 'No Deployment owns a kubeadm control-plane component; the kubelet runs it from a file on the node.',
          },
        ],
      },
    ],
    parentAnchor: 'control-plane-dependency-map',
    parentSectionTitle: 'Control Plane Dependency Map',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [STATIC_PODS_SOURCE],
  },
  {
    id: 'cka-5-3-manifest-backups',
    number: 3,
    title: 'A Backup Beside a Manifest Is Loaded Too',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The kubelet processes every file in the static Pod directory whose name does not start with a dot. It does not filter by extension, so kube-apiserver.yaml.bak or kube-apiserver.yaml.orig is read as a second Pod with the same name, and the outdated spec can silently take effect. This is a classic way to "fix" a manifest and see nothing change. Keep backups outside the watched directory, for example in /etc/kubernetes/backup/.',
    workedExample: {
      title: 'A safe backup before editing',
      language: 'bash',
      code: [
        '# On a disposable lab control-plane node: a new backup directory per run.',
        'backup_dir="/etc/kubernetes/backup/$(date -u +%Y%m%dT%H%M%SZ)"',
        'sudo mkdir -p /etc/kubernetes/backup   # the parent, outside the manifest directory',
        'sudo mkdir "$backup_dir"   # fails instead of reusing an existing run',
        'sudo cp /etc/kubernetes/manifests/kube-scheduler.yaml "$backup_dir/"   # a new directory, so nothing is overwritten',
        '',
        '# Afterwards, confirm one file per component and no stray copies:',
        'sudo ls -la /etc/kubernetes/manifests/',
      ].join('\n'),
      takeaway: 'Only names starting with a dot are ignored; an extension never hides a file from the kubelet. A fresh directory per run keeps an earlier backup from being overwritten.',
    },
    checks: [
      {
        id: 'cka-5-3-manifest-backups-q1',
        prompt:
          'You copied kube-scheduler.yaml to kube-scheduler.yaml.bak in /etc/kubernetes/manifests/, fixed a flag in the original, and the scheduler still misbehaves. What is the most likely cause?',
        options: [
          {
            id: 'a',
            label: 'The kubelet needs a node reboot to notice changed manifests.',
            correct: false,
            explanation: 'The kubelet rescans the directory periodically; no reboot is needed to pick up a changed file.',
          },
          {
            id: 'b',
            label: 'The kubelet is also loading the .bak file, which defines the same Pod with the old flag.',
            correct: true,
            explanation:
              'Correct. There is no extension filter, so both files are read. Move the backup out of the directory, then confirm a new scheduler container started.',
          },
          {
            id: 'c',
            label: 'Files ending in .yaml are ignored unless they are listed in the kubelet configuration.',
            correct: false,
            explanation: 'The kubelet loads every non-dot file in staticPodPath; there is no per-file list.',
          },
        ],
      },
    ],
    parentAnchor: 'control-plane-dependency-map',
    parentSectionTitle: 'Control Plane Dependency Map',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [STATIC_PODS_SOURCE],
  },
  {
    id: 'cka-5-3-api-down-node-tools',
    number: 4,
    title: 'When kubectl Cannot Reach the API Server',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'If the API server is down, kubectl can only repeat the symptom. Move to the control-plane node: crictl talks to the container runtime directly and shows whether the kube-apiserver container exists, keeps exiting, or never started. Its logs usually name the cause, such as a missing certificate file, a bad flag or an unreachable etcd. The kubelet journal adds what the kubelet did with the manifest. Inspect before you restart anything, because restarts rotate the evidence.',
    workedExample: {
      title: 'Node-local evidence for an API outage',
      language: 'bash',
      code: [
        '# On the control-plane node (root shell):',
        'crictl ps -a --name kube-apiserver',
        'crictl logs --tail=50 "${CONTAINER_ID:?}"   # an ID from the listing above',
        'journalctl --no-pager -u kubelet --since "20 minutes ago" | grep -i apiserver',
      ].join('\n'),
      takeaway: 'Use a crictl from the cri-tools minor that matches the cluster; the project recommends matching minors.',
    },
    checks: [
      {
        id: 'cka-5-3-api-down-node-tools-q1',
        prompt:
          'crictl ps -a shows kube-apiserver containers exiting every few seconds, and the latest log says etcd cluster is unavailable. What do you check next?',
        options: [
          {
            id: 'a',
            label: 'etcd health with authenticated etcdctl, before changing any API server flag.',
            correct: true,
            explanation:
              'Correct. The API server is reporting its storage dependency. Restarting it again will not repair etcd quorum, disk or TLS problems.',
          },
          {
            id: 'b',
            label: 'Delete the kube-apiserver mirror Pod so the kubelet starts a clean copy.',
            correct: false,
            explanation: 'Deleting the mirror does not restart the static Pod or touch etcd; the dependency failure remains.',
          },
          {
            id: 'c',
            label: 'Scheduler logs, because new Pods cannot be scheduled while the API is down.',
            correct: false,
            explanation: 'Scheduling symptoms are downstream of the API outage. Fix the API server dependency first.',
          },
        ],
      },
    ],
    parentAnchor: 'select-an-api-server-container-explicitly',
    parentSectionTitle: 'Select an API server container explicitly',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Debugging Kubernetes nodes with crictl',
        url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/',
      },
    ],
  },
  {
    id: 'cka-5-3-cert-expiry',
    number: 5,
    title: 'Certificate Expiry Runs on a Calendar',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubeadm-generated client certificates expire after one year by default and CA certificates after ten. kubeadm upgrade renews the certificates it manages, so a cluster upgraded at least yearly rarely meets expiry, while one left alone for a year is the classic x509 outage. kubeadm certs check-expiration lists the certificates kubeadm manages and whether each is externally managed. A manual renewal writes new files; the kubeadm docs then say to restart the control-plane static Pods, by moving each manifest out of the directory and back, because not every component reloads every certificate on its own.',
    workedExample: {
      title: 'Reading the expiry table',
      language: 'bash',
      code: [
        '# On the control-plane node:',
        'sudo kubeadm certs check-expiration',
        '',
        '# One certificate in detail:',
        'sudo openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -dates',
      ].join('\n'),
      takeaway: 'Match the expired certificate to the identity in the error before planning any renewal.',
    },
    checks: [
      {
        id: 'cka-5-3-cert-expiry-q1',
        prompt: 'You ran kubeadm certs renew all on a lab control plane. What does the kubeadm documentation say to do next, and why?',
        options: [
          {
            id: 'a',
            label: 'Nothing: every control-plane component reloads renewed certificates by itself.',
            correct: false,
            explanation:
              'Some consumers do reload (the API server watches its own serving pair), but the docs say dynamic reload is not supported for every component and certificate.',
          },
          {
            id: 'b',
            label: 'Restart the control-plane static Pods, then verify what each consumer now presents or uses.',
            correct: true,
            explanation:
              'Correct. The kubeadm docs say to restart the control plane Pods after renewal, by moving each manifest out of the directory and back, because reload support varies.',
          },
          {
            id: 'c',
            label: 'Create a new CA, because renewal needs one every time.',
            correct: false,
            explanation: 'kubeadm certs renew signs new certificates with the existing CA; it does not need a new CA.',
          },
        ],
      },
    ],
    parentAnchor: 'diagnosing-api-server-and-certificate-failures',
    parentSectionTitle: 'Diagnosing API Server and Certificate Failures',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Certificate Management with kubeadm',
        url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/',
      },
    ],
  },
  {
    id: 'cka-5-3-pending-not-diagnosis',
    number: 6,
    title: 'Pending Is Not a Diagnosis',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Pending covers time before and after scheduling, so first check spec.nodeName: a Pod with a node is pulling images or starting. An unassigned Pod either got no scheduling decision or got one that rejected every node. FailedScheduling events tell you which: if they list taints, selectors or insufficient resources, the scheduler is working and the fix is in the Pod or the nodes. If all new Pods stay Pending with no such events, check the scheduler itself: its static Pod, its kubeconfig, and its leader election Lease, whose renewTime stops moving when no instance is leading.',
    workedExample: {
      title: 'Scheduler or placement?',
      language: 'bash',
      code: [
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" get events -A --field-selector reason=FailedScheduling',
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pod -l component=kube-scheduler',
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get lease kube-scheduler -o yaml',
      ].join('\n'),
      takeaway: 'Events with reasons mean the scheduler ran; silence plus a stale Lease points at the scheduler.',
    },
    checks: [
      {
        id: 'cka-5-3-pending-not-diagnosis-q1',
        prompt:
          'A new Pod is Pending, and its FailedScheduling event says that none of the 3 nodes is available because each has a taint the Pod does not tolerate. Is the scheduler down?',
        options: [
          {
            id: 'a',
            label: 'Yes. Any Pending Pod means the scheduler is not running.',
            correct: false,
            explanation: 'Pending is a phase, not proof the scheduler is down; this FailedScheduling event was written by the scheduler after it evaluated every node.',
          },
          {
            id: 'b',
            label: 'No. The scheduler evaluated every node and rejected them because of taints.',
            correct: true,
            explanation: 'Correct. Fix the toleration or the node taints; the scheduler manifest is not the problem.',
          },
        ],
      },
      {
        id: 'cka-5-3-pending-not-diagnosis-q2',
        prompt: 'With the scheduler down in a lab, can you place a pending Pod by patching spec.nodeName?',
        options: [
          {
            id: 'a',
            label: 'Yes, kubectl patch with a nodeName binds it immediately.',
            correct: false,
            explanation: 'Pod update validation does not allow changing nodeName, so the API server rejects the patch.',
          },
          {
            id: 'b',
            label: 'No. Recreate a bare Pod with spec.nodeName already set, or restore the scheduler.',
            correct: true,
            explanation:
              'Correct. The scheduler binds through the binding subresource; a user can only set nodeName when creating the Pod.',
          },
        ],
      },
    ],
    parentAnchor: 'restoring-scheduling-and-reconciliation',
    parentSectionTitle: 'Restoring Scheduling and Reconciliation',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Leases',
        url: 'https://kubernetes.io/docs/concepts/architecture/leases/',
      },
      {
        title: 'Kubernetes Docs: Assigning Pods to Nodes',
        url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/',
      },
    ],
  },
  {
    id: 'cka-5-3-no-reconciliation',
    number: 7,
    title: 'The API Works but Nothing Reconciles',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The controller manager runs many reconciliation loops in one binary: ReplicaSets, Jobs, nodes, EndpointSlices, service accounts, garbage collection and more. When it fails, the API still accepts objects but nothing follows from them: a Deployment gets no ReplicaSet, deleted Pods are not replaced, and Services get no EndpointSlices. Because kubectl still works, this failure is easy to miss. Check the kube-controller-manager static Pod and its logs before blaming the scheduler.',
    workedExample: {
      title: 'Confirming the controller manager',
      language: 'bash',
      code: [
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pod -l component=kube-controller-manager',
        'kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system logs "kube-controller-manager-${CP_NODE_NAME:?}" | grep -i error',
      ].join('\n'),
      takeaway: 'No ReplicaSet for a new Deployment is a controller manager symptom; the scheduler never creates objects.',
    },
    checks: [
      {
        id: 'cka-5-3-no-reconciliation-q1',
        prompt: 'A new Deployment exists, but kubectl get rs shows no ReplicaSet for it. Which component do you examine first?',
        options: [
          {
            id: 'a',
            label: 'kube-scheduler, because no Pods exist.',
            correct: false,
            explanation: 'The scheduler only assigns nodes to Pods that already exist; it never creates ReplicaSets or Pods.',
          },
          {
            id: 'b',
            label: 'kube-controller-manager, because the Deployment controller creates ReplicaSets.',
            correct: true,
            explanation: 'Correct. Desired state was stored but not reconciled, which points at the controller manager.',
          },
          {
            id: 'c',
            label: 'etcd, because the ReplicaSet must have been lost from storage.',
            correct: false,
            explanation: 'The Deployment was stored and read back, so storage works. The missing object was never created.',
          },
        ],
      },
    ],
    parentAnchor: 'restoring-scheduling-and-reconciliation',
    parentSectionTitle: 'Restoring Scheduling and Reconciliation',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: kube-controller-manager',
        url: 'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/',
      },
      {
        title: 'Kubernetes Docs: EndpointSlices',
        url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
      },
    ],
  },
  {
    id: 'cka-5-3-etcd-health-limits',
    number: 8,
    title: 'What etcd Endpoint Health Does and Does Not Prove',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'etcdctl endpoint health tries to read a key through consensus (a permission-denied answer still counts), then reports unhealthy if the alarm list fails or shows NOSPACE or CORRUPT. It needs the etcd CA and a client pair etcd trusts, such as kubeadm\'s etcd/healthcheck-client; without them a failure only proves your command was incomplete. A healthy answer says the endpoint answered through consensus with no active alarm. It does not say the data is what you expect, so a restore is accepted only when a known marker is readable again through the API. Since etcd 3.6, snapshot status and restore are etcdutl commands; etcdctl keeps snapshot save.',
    workedExample: {
      title: 'Authenticated health on a kubeadm node',
      language: 'bash',
      code: [
        'sudo etcdctl --endpoints=https://127.0.0.1:2379 \\',
        '  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\',
        '  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \\',
        '  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \\',
        '  endpoint health',
      ].join('\n'),
      takeaway: 'Pair health with member list and endpoint status before judging quorum.',
    },
    checks: [
      {
        id: 'cka-5-3-etcd-health-limits-q1',
        prompt: 'After a restore, endpoint health reports healthy. Can you accept the recovery?',
        options: [
          {
            id: 'a',
            label: 'Yes. A healthy endpoint means the restored data is correct.',
            correct: false,
            explanation: 'Health shows the endpoint answered through consensus with no active alarm; it says nothing about which data came back.',
          },
          {
            id: 'b',
            label: 'Not yet. Confirm a snapshot-era marker through the API and that controllers reconcile.',
            correct: true,
            explanation: 'Correct. Recovery is proven by the expected state and working controllers, not by liveness.',
          },
        ],
      },
      {
        id: 'cka-5-3-etcd-health-limits-q2',
        prompt: 'An old runbook restores with etcdctl snapshot restore, and etcdctl rejects it on a current kubeadm node. Why?',
        options: [
          {
            id: 'a',
            label: 'etcd 3.6 removed etcdctl snapshot restore; current etcd restores with etcdutl snapshot restore.',
            correct: true,
            explanation: 'Correct. The tool changed; the rest of the restore plan still applies.',
          },
          {
            id: 'b',
            label: 'The node is missing ETCDCTL_API=3, so etcdctl falls back to the v2 API.',
            correct: false,
            explanation: 'The subcommand no longer exists in etcdctl; no environment variable brings it back.',
          },
        ],
      },
    ],
    parentAnchor: 'evaluating-etcd-and-static-pod-recovery',
    parentSectionTitle: 'Evaluating etcd and Static Pod Recovery',
    labId: CKA_5_3_LAB_ID,
    labUrl: CKA_5_3_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: Operating etcd clusters for Kubernetes',
        url: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
      },
      {
        title: 'etcd Docs: Disaster recovery (v3.7)',
        url: 'https://etcd.io/docs/v3.7/op-guide/recovery/',
      },
    ],
  },
];

export const CKA_MODULE_5_3_PACK: DailyPack = {
  id: 'cka-module-5.3',
  title: 'CKA Control Plane Failures',
  subtitle:
    'Eight 3–5 minute units from CKA Module 5.3 — triage in dependency order, static Pods, certificates, scheduling, reconciliation and etcd.',
  parentModulePath: CKA_5_3_PARENT_MODULE_PATH,
  parentModuleTitle: CKA_5_3_PARENT_MODULE_TITLE,
  labId: CKA_5_3_LAB_ID,
  labUrl: CKA_5_3_LAB_URL,
  units: CKA_MODULE_5_3_UNITS,
};
