/**
 * Daily Dojo pack: seven units derived from CKS Module 2.4 (Kubernetes Security Upgrades),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'cks-2.4-kubernetes-upgrades';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cks-2.4-kubernetes-upgrades';

const OFFICIAL_CVE_FEED = {
  title: 'Kubernetes Docs: Official CVE Feed',
  url: 'https://kubernetes.io/docs/reference/issues-security/official-cve-feed/',
};
const KUBEADM_UPGRADE = {
  title: 'Kubernetes Docs: Upgrading kubeadm clusters',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/',
};
const CHANGE_PKG_REPO = {
  title: 'Kubernetes Docs: Changing the Kubernetes Package Repository',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/change-package-repository/',
};
const ETCD_BACKUP = {
  title: 'Kubernetes Docs: Operating etcd clusters for Kubernetes',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
};
const PKI_CERTS = {
  title: 'Kubernetes Docs: PKI Certificates and Requirements',
  url: 'https://kubernetes.io/docs/setup/best-practices/certificates/',
};
const FEATURE_GATES_REMOVED = {
  title: 'Kubernetes Docs: Feature Gates (removed)',
  url: 'https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/',
};
const DEPRECATION_GUIDE = {
  title: 'Kubernetes Docs: Deprecated API Migration Guide',
  url: 'https://kubernetes.io/docs/reference/using-api/deprecation-guide/',
};
const POD_SECURITY_ADMISSION = {
  title: 'Kubernetes Docs: Pod Security Admission',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-admission/',
};
const STATIC_PODS = {
  title: 'Kubernetes Docs: Static Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cks-2-4-support-window-audit',
    number: 1,
    title: 'Support Window vs. Running Cluster Audit',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Kubernetes maintains release branches for the newest three minor versions (roughly one year of patch support per minor); end-of-life minors receive no new security patches even though existing clusters keep running. Auditing versions also requires more than kubectl version, because kubectl version only reports the single API server instance that answered. In HA clusters, inspect every kube-apiserver Pod image in kube-system plus every node\'s kubeletVersion.',
    workedExample: {
      title: 'Audit every control-plane image and node kubelet',
      language: 'bash',
      code: [
        'kubectl get pods -n kube-system -l component=kube-apiserver \\',
        '  -o jsonpath=\'{range .items[*]}{.spec.nodeName}: {.spec.containers[0].image}{"\\n"}{end}\'',
        'kubectl get nodes -o jsonpath=\'{range .items[*]}{.metadata.name}: {.status.nodeInfo.kubeletVersion}{"\\n"}{end}\'',
      ].join('\n'),
      takeaway:
        'Working is not supported, and one API server answer cannot prove that all HA control-plane nodes and kubelets are patched.',
    },
    checks: [
      {
        id: 'cks-2-4-support-window-audit-q1',
        prompt: 'In a three-node HA control plane, why is kubectl version alone insufficient to confirm all API servers are upgraded?',
        options: [
          {
            id: 'a',
            label: 'kubectl version reports only the single API server instance that answered the request.',
            correct: true,
            explanation: 'Correct. Inspect every kube-apiserver Pod image in kube-system to detect a mixed control-plane fleet.',
          },
          {
            id: 'b',
            label: 'kubectl version only prints the kubelet version on the local host.',
            correct: false,
            explanation: 'kubectl version prints the client and one answering API server version, not kubelet versions.',
          },
        ],
      },
    ],
    parentAnchor: 'security-implications-of-versions',
    parentSectionTitle: 'Security Implications of Versions',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [OFFICIAL_CVE_FEED, KUBEADM_UPGRADE],
  },
  {
    id: 'cks-2-4-cve-target-selection',
    number: 2,
    title: 'Select the Narrowest Fixed Patch Target',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Read three facts from a Kubernetes CVE advisory: affected versions, fixed versions, and exploit conditions. The safest target is usually the smallest fixed release reachable within your support window: if your cluster is on a supported minor and a patch in that minor contains the fix, a same-minor patch upgrade has a much smaller behavioral blast radius than crossing a minor boundary. Interim controls (Pod Security Admission, RBAC, seccomp) can reduce exposure while scheduling maintenance, but they never replace upgrading.',
    workedExample: {
      title: 'Map an advisory to the narrowest safe target',
      language: 'text',
      code: [
        'Advisory fixed:   v1.35.9, v1.36.4, v1.37.0',
        'Production now:   v1.36.2 (supported minor)',
        'Narrowest target: v1.36.4 (same-minor patch, minimal API/default churn)',
      ].join('\n'),
      takeaway:
        'If the current minor is end-of-life, no fixed patch will arrive—plan a one-minor-at-a-time upgrade into a supported minor.',
    },
    checks: [
      {
        id: 'cks-2-4-cve-target-selection-q1',
        prompt: 'Production runs v1.36.2 (supported), and a high-severity CVE is fixed in v1.36.4 and v1.37.0. Which target minimizes disruption while fixing the CVE?',
        options: [
          {
            id: 'a',
            label: 'v1.36.4, the fixed patch inside the already-supported 1.36 minor.',
            correct: true,
            explanation: 'Correct. A same-minor fixed patch avoids the API removals and default changes of a minor upgrade.',
          },
          {
            id: 'b',
            label: 'Wait for v1.36 to reach end-of-life while relying on Pod Security Admission alone.',
            correct: false,
            explanation: 'Interim controls reduce reachability temporarily, but they do not patch the vulnerable binary.',
          },
        ],
      },
    ],
    parentAnchor: 'cve-triage-and-upgrade-target-selection',
    parentSectionTitle: 'CVE Triage and Upgrade Target Selection',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [OFFICIAL_CVE_FEED, DEPRECATION_GUIDE],
  },
  {
    id: 'cks-2-4-backup-and-removal-scans',
    number: 3,
    title: 'Pre-Upgrade Etcd Snapshot and Removal Scans',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Before changing the control plane, take a stacked-etcd snapshot with etcdctl using the etcd CA and etcd/healthcheck-client.crt/.key (not etcd\'s server cert/key) and verify readability with etcdutl snapshot status. Scan for deprecated APIs with the apiserver_requested_deprecated_apis metric (finding callers via audit events carrying "k8s.io/deprecated":"true"), and check breaking removals: gitRepo volumes disabled in 1.36, Service externalIPs deprecated in 1.36, kubelet failCgroupV1 defaulting to true, and static Pod API references prohibited in 1.37.',
    workedExample: {
      title: 'Save and verify the etcd snapshot before upgrading',
      language: 'bash',
      code: [
        'etcdctl --endpoints=https://127.0.0.1:2379 \\',
        '  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\',
        '  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \\',
        '  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \\',
        '  snapshot save /root/etcd-backup.db && \\',
        '  etcdutl --write-out=table snapshot status /root/etcd-backup.db',
      ].join('\n'),
      takeaway:
        'A YAML export helps compare workloads, but only a verified etcd snapshot protects the control-plane datastore.',
    },
    checks: [
      {
        id: 'cks-2-4-backup-and-removal-scans-q1',
        prompt: 'On a kubeadm cluster with stacked etcd, which client certificate pair should etcdctl use for snapshot save?',
        options: [
          {
            id: 'a',
            label: '/etc/kubernetes/pki/etcd/healthcheck-client.crt and healthcheck-client.key.',
            correct: true,
            explanation: 'Correct. kubeadm generates healthcheck-client for etcdctl; --cert-file in etcd.yaml is etcd\'s server certificate.',
          },
          {
            id: 'b',
            label: 'kubectl get all -A -o yaml replaces the etcd snapshot for control-plane recovery.',
            correct: false,
            explanation: 'Workload YAML exports do not capture complete cluster state or replace an etcd datastore snapshot.',
          },
        ],
      },
    ],
    parentAnchor: 'cve-triage-and-upgrade-target-selection',
    parentSectionTitle: 'CVE Triage and Upgrade Target Selection',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ETCD_BACKUP, PKI_CERTS, STATIC_PODS],
  },
  {
    id: 'cks-2-4-kubeadm-ordered-workflow',
    number: 4,
    title: 'Ordered Kubeadm Control-Plane and Kubelet Upgrade',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Kubeadm upgrades move one minor version at a time. For a minor upgrade, switch each node\'s pkgs.k8s.io repository URL to the new minor first (same-minor patch upgrades need no repo edit). Unhold, install the exact package version, and re-hold to block unintended upgrades. Upgrade EVERY control-plane API server first (kubeadm upgrade plan/diff/apply on the first control-plane node; kubeadm upgrade node on additional control-plane nodes) and verify all kube-apiserver Pods match the target before upgrading any kubelet. Drain each node with --ignore-daemonsets --timeout=10m before upgrading kubelet, and uncordon only once the node is Ready AND reports the target kubeletVersion.',
    workedExample: {
      title: 'Two-phase kubeadm upgrade sequence',
      language: 'text',
      code: [
        'Phase 1 (every CP):  upgrade kubeadm -> plan/diff/apply (1st CP) or upgrade node (other CPs)',
        'Gate:                verify ALL kube-apiserver Pods run the target version',
        'Phase 2 (each node): drain --ignore-daemonsets --timeout=10m -> upgrade kubelet -> restart -> uncordon when Ready at target',
      ].join('\n'),
      takeaway:
        'kubeadm upgrade apply and kubeadm upgrade node also renew kubeadm-managed certificates by default unless --certificate-renewal=false is passed.',
    },
    checks: [
      {
        id: 'cks-2-4-kubeadm-ordered-workflow-q1',
        prompt: 'In an HA cluster, you finish kubeadm upgrade apply v1.37.x on control-plane-1 while control-plane-2 still runs v1.36.x. Can you upgrade control-plane-1\'s kubelet to v1.37.x now?',
        options: [
          {
            id: 'a',
            label: 'No; upgrade every kube-apiserver instance to v1.37.x first so no kubelet is newer than any reachable API server.',
            correct: true,
            explanation: 'Correct. kubelet.conf targets the HA control-plane endpoint, so a v1.37 kubelet violates skew against a v1.36 API server.',
          },
          {
            id: 'b',
            label: 'Yes, because control-plane-1\'s local API server is already on v1.37.x.',
            correct: false,
            explanation: 'In HA kubeadm clusters, kubelet talks to the cluster control-plane endpoint and can reach any API server instance.',
          },
        ],
      },
    ],
    parentAnchor: 'upgrade-the-control-plane-then-the-kubelets',
    parentSectionTitle: 'Upgrade the control plane, then the kubelets',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [KUBEADM_UPGRADE, CHANGE_PKG_REPO],
  },
  {
    id: 'cks-2-4-version-skew-and-gates',
    number: 5,
    title: 'Version Skew Rules and Removed Feature Gates',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Version skew defines supported combinations: HA kube-apiserver instances must stay within one minor; controller-manager and scheduler must be the same minor or one older than the API server; kubelet must never be newer than any API server it can reach and may be up to three minors older (skew-legal does not mean supported or patched—an EOL kubelet still lacks security fixes); kubectl is supported within one minor older or newer. Also clear stale --feature-gates flags from static Pod manifests before upgrading: once a gate is removed, the new binary rejects it.',
    workedExample: {
      title: 'Inspect manifests and kubelet config for stale feature gates',
      language: 'bash',
      code: [
        'sudo grep -rn -- \'--feature-gates\' /etc/kubernetes/manifests/',
        'kubectl get --raw "/api/v1/nodes/<node-name>/proxy/configz" | grep -o \'"featureGates":{[^}]*}\'',
      ].join('\n'),
      takeaway:
        'Check removed feature gates and deprecated kubeadm config APIs (v1beta3 removed in 1.37) before starting the maintenance window.',
    },
    checks: [
      {
        id: 'cks-2-4-version-skew-and-gates-q1',
        prompt: 'A Kubernetes 1.37 API server runs with a 1.34 kubelet. Is that combination skew-legal, and is it secure to keep running?',
        options: [
          {
            id: 'a',
            label: 'Skew-legal (within 3 minors), but insecure because 1.34 is end-of-life and receives no security patches.',
            correct: true,
            explanation: 'Correct. Skew-legal proves upstream compatibility testing, not that the older minor is still patched.',
          },
          {
            id: 'b',
            label: 'Both skew-legal and fully supported for security patches as long as the API server is on 1.37.',
            correct: false,
            explanation: 'Patch support follows each component\'s minor release window, not the API server\'s newer minor.',
          },
        ],
      },
    ],
    parentAnchor: 'compatibility-deprecations-and-version-skew',
    parentSectionTitle: 'Compatibility, Deprecations, and Version Skew',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [FEATURE_GATES_REMOVED, DEPRECATION_GUIDE],
  },
  {
    id: 'cks-2-4-post-upgrade-probes',
    number: 6,
    title: 'Prove RBAC, Pod Security, and Benchmarks After Upgrade',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Post-upgrade verification proves the cluster is safer, not just newer. Test RBAC with both an allowed action and a denied action via SelfSubjectAccessReview (checking allowed and an empty evaluationError, since kubectl auth can-i prints "no" on evaluation errors too). Test Pod Security Admission negatively by sending a privileged Pod with --dry-run=server into a Restricted namespace so nothing is stored. Run kube-bench with --json and record node, detected_version, version, node_type, and failure reason before blaming the upgrade for a benchmark delta.',
    workedExample: {
      title: 'Run a non-destructive negative Pod Security probe',
      language: 'bash',
      code: [
        'kubectl create --dry-run=server -f privileged-pod.yaml -n "$PROBE_NS"',
        '# Expect: Forbidden: violates PodSecurity "restricted:..."',
        './kube-bench run --targets=master --json',
      ].join('\n'),
      takeaway:
        'Listing webhooks or seeing Ready nodes is only an inventory; active allow/deny probes prove enforcement still runs.',
    },
    checks: [
      {
        id: 'cks-2-4-post-upgrade-probes-q1',
        prompt: 'Why should a post-upgrade Pod Security Admission check submit the privileged test Pod with --dry-run=server?',
        options: [
          {
            id: 'a',
            label: 'It exercises the full admission chain without persisting or running the privileged Pod if enforcement is broken.',
            correct: true,
            explanation: 'Correct. Server-side dry-run proves admission rejection safely without leaving a privileged Pod running.',
          },
          {
            id: 'b',
            label: 'Because --dry-run=server skips admission webhooks and tests only client-side YAML syntax.',
            correct: false,
            explanation: 'Client-side dry-run skips the API server; server-side dry-run runs through admission without persisting to etcd.',
          },
        ],
      },
    ],
    parentAnchor: 'verification-rollback-and-managed-cluster-paths',
    parentSectionTitle: 'Verification, Rollback, and Managed Cluster Paths',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_SECURITY_ADMISSION, KUBEADM_UPGRADE],
  },
  {
    id: 'cks-2-4-rollback-and-managed-scope',
    number: 7,
    title: 'Layered Rollback and Managed Cluster Boundaries',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Roll back for broken API server startup, authn/authz/RBAC failures, CNI breakage, or admission rejecting valid workloads—not for deprecated API warnings that need manifest fixes. kubeadm has no control-plane downgrade command: recovery is layered across static Pod manifests (/etc/kubernetes/tmp/kubeadm-backup-manifests-*), etcd snapshot restore (which restores ONLY the datastore, not manifests or packages), and exact-version package downgrades. In managed clusters (EKS, GKE, AKS), providers may offer fixed releases later than upstream, and you still own node images, add-ons, webhooks, RBAC, and post-upgrade verification.',
    workedExample: {
      title: 'Match each rollback layer to what it restores',
      language: 'text',
      code: [
        'Static Pod manifests: /etc/kubernetes/tmp/kubeadm-backup-manifests-* (leave no extra files in manifests dir)',
        'Cluster datastore:    verified etcd snapshot (restores etcd only, not manifests or host packages)',
        'Host packages:        switch pkgs.k8s.io minor if needed -> unhold -> install exact version -> hold',
      ].join('\n'),
      takeaway:
        'A managed control-plane upgrade banner does not prove worker node images, kubelets, webhooks, and policies are patched and healthy.',
    },
    checks: [
      {
        id: 'cks-2-4-rollback-and-managed-scope-q1',
        prompt: 'If you restore an etcd snapshot taken before a failed kubeadm upgrade, what does that restore revert?',
        options: [
          {
            id: 'a',
            label: 'Only the etcd datastore; static Pod manifests, component images, and host packages must be restored separately.',
            correct: true,
            explanation: 'Correct. Recovery spans distinct layers—datastore, manifests, and packages—so rehearse the full runbook beforehand.',
          },
          {
            id: 'b',
            label: 'The entire control plane, including kubelet and kubeadm packages on every node.',
            correct: false,
            explanation: 'Etcd stores cluster API state, not host APT/RPM packages or local static Pod manifest files.',
          },
        ],
      },
    ],
    parentAnchor: 'verification-rollback-and-managed-cluster-paths',
    parentSectionTitle: 'Verification, Rollback, and Managed Cluster Paths',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [KUBEADM_UPGRADE, ETCD_BACKUP],
  },
];

export const CKS_MODULE_2_4_PACK: DailyPack = {
  id: 'cks-module-2.4',
  title: 'CKS Kubernetes Security Upgrades',
  subtitle: 'Seven 3–5 minute units on support windows, CVE triage, etcd backups, ordered kubeadm upgrades, version skew, security probes, and rollback.',
  parentModulePath: '/k8s/cks/part2-cluster-hardening/module-2.4-kubernetes-upgrades/',
  parentModuleTitle: 'Module 2.4: Kubernetes Security Upgrades',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
