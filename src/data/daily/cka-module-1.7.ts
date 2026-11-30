/**
 * Daily Dojo pack: nine units derived from CKA Module 1.7 (kubeadm Basics - Cluster Bootstrap),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_1_7_PARENT_PATH = '/k8s/cka/part1-cluster-architecture/module-1.7-kubeadm/';
export const CKA_MODULE_1_7_PARENT_TITLE = 'Module 1.7: kubeadm Basics - Cluster Bootstrap';
export const CKA_MODULE_1_7_LAB_ID = 'cka-1.7-kubeadm';
export const CKA_MODULE_1_7_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-1.7-kubeadm';

const KUBEADM_INIT = {
  title: 'Kubernetes Docs: kubeadm init',
  url: 'https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-init/',
};
const KUBEADM_INIT_PHASE = {
  title: 'Kubernetes Docs: kubeadm init phase',
  url: 'https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-init-phase/',
};
const INSTALL_KUBEADM = {
  title: 'Kubernetes Docs: Installing kubeadm',
  url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/',
};
const CONTAINER_RUNTIMES = {
  title: 'Kubernetes Docs: Container Runtimes',
  url: 'https://kubernetes.io/docs/setup/production-environment/container-runtimes/',
};
const CREATE_CLUSTER = {
  title: 'Kubernetes Docs: Creating a cluster with kubeadm',
  url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/',
};
const KUBEADM_CONFIG_V1BETA4 = {
  title: 'Kubernetes Docs: kubeadm Configuration (v1beta4)',
  url: 'https://kubernetes.io/docs/reference/config-api/kubeadm-config.v1beta4/',
};
const KUBEADM_CONFIG = {
  title: 'Kubernetes Docs: kubeadm config',
  url: 'https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-config/',
};
const KUBEADM_JOIN = {
  title: 'Kubernetes Docs: kubeadm join',
  url: 'https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-join/',
};
const KUBEADM_TOKEN = {
  title: 'Kubernetes Docs: kubeadm token',
  url: 'https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-token/',
};
const STATIC_PODS = {
  title: 'Kubernetes Docs: Create static Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/',
};
const KUBEADM_CERTS = {
  title: 'Kubernetes Docs: Certificate Management with kubeadm',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/',
};
const ETCD_OPERATIONS = {
  title: 'Kubernetes Docs: Operating etcd clusters for Kubernetes',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
};
const KUBEADM_UPGRADE = {
  title: 'Kubernetes Docs: Upgrading kubeadm clusters',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/',
};
const SAFELY_DRAIN = {
  title: 'Kubernetes Docs: Safely Drain a Node',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/',
};
const KUBEADM_RESET = {
  title: 'Kubernetes Docs: kubeadm reset',
  url: 'https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-reset/',
};

export const CKA_MODULE_1_7_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-1-7-bootstrap-phases',
    number: 1,
    title: 'Read kubeadm init as a Sequence of Phases',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubeadm init is not one opaque step. It runs named phases in order: preflight checks the host, certs writes the CAs and certificates into /etc/kubernetes/pki, kubeconfig writes admin.conf, super-admin.conf and the component kubeconfigs, etcd and control-plane write static Pod manifests into /etc/kubernetes/manifests, kubelet-start configures and starts kubelet, and wait-control-plane waits until kubelet and every control-plane component are healthy. Later phases upload the configuration as ConfigMaps, mark the node as control plane, create the bootstrap token, install CoreDNS and kube-proxy as add-ons, and print the join command. kubeadm installs no CNI plugin, so CoreDNS stays Pending until you install one. The phase that failed tells you which layer to inspect.',
    workedExample: {
      title: 'Map a failed init to the layer to inspect',
      language: 'text',
      code: [
        '[preflight] error ...                 -> host: runtime socket, ports, cgroups, ip_forward',
        '[wait-control-plane] timed out ...    -> kubelet logs and static Pod containers (crictl)',
        'init succeeded, CoreDNS Pending       -> no CNI plugin installed yet',
      ].join('\n'),
      takeaway: 'Read the first failing phase prefix; later errors are usually its consequences.',
    },
    checks: [
      {
        id: 'cka-1-7-bootstrap-phases-q1',
        prompt:
          'kubeadm init has written every certificate and static Pod manifest, then fails in wait-control-plane. What do you inspect first?',
        options: [
          {
            id: 'a',
            label: 'kubelet status and logs, and the static Pod containers through crictl.',
            correct: true,
            explanation:
              'Correct. The files exist, so the failure is in starting them: kubelet runs static Pods, and crictl shows whether their containers start.',
          },
          {
            id: 'b',
            label: 'The CNI plugin, because CoreDNS needs Pod networking.',
            correct: false,
            explanation:
              'CNI matters after the control plane is up. The control-plane static Pods use the host network and do not wait for a CNI.',
          },
          {
            id: 'c',
            label: 'The bootstrap token, because it may have expired.',
            correct: false,
            explanation: 'The bootstrap-token phase runs after wait-control-plane, and tokens only matter for joining nodes.',
          },
        ],
      },
    ],
    parentAnchor: 'bootstrap-anatomy-what-kubeadm-builds',
    parentSectionTitle: 'Bootstrap Anatomy: What kubeadm Builds',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [KUBEADM_INIT, KUBEADM_INIT_PHASE],
  },
  {
    id: 'cka-1-7-host-prerequisites',
    number: 2,
    title: 'Prepare the Host: Swap, cgroups, and the Runtime',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubeadm does not install the container runtime, kubelet, kubeadm or kubectl; you install them first, from the pkgs.k8s.io repository for the cluster minor, and hold the packages. Three host settings decide whether kubelet can start. Swap: kubelet failSwapOn defaults to true, so kubelet exits on a host with swap unless you configure it to tolerate swap. kubeadm only warns about swap in preflight, so the visible failure is a wait-control-plane timeout. cgroups: since Kubernetes 1.35 kubelet refuses cgroup v1 by default and kubeadm preflight fails on it, so use cgroup v2. cgroup driver: kubelet and runtime must agree, systemd is recommended on cgroup v2, and with containerd 2.0 or later kubelet reads the driver from the runtime through the CRI RuntimeConfig call.',
    workedExample: {
      title: 'Check the host before kubeadm init',
      language: 'bash',
      code: [
        'swapon --show                       # empty output: no active swap',
        'stat -fc %T /sys/fs/cgroup          # cgroup2fs: cgroup v2',
        'sysctl net.ipv4.ip_forward          # must be 1',
        'sudo crictl info >/dev/null && echo runtime OK',
      ].join('\n'),
      takeaway: 'Fix the host first; kubeadm flags cannot repair a missing runtime, swap, or a cgroup v1 host.',
    },
    checks: [
      {
        id: 'cka-1-7-host-prerequisites-q1',
        prompt:
          'On a host with swap enabled and default kubelet settings, kubeadm preflight prints only a warning. What happens next?',
        options: [
          {
            id: 'a',
            label: 'init completes and the cluster runs with swap enabled for workloads.',
            correct: false,
            explanation:
              'With failSwapOn at its default of true, kubelet does not start, so no control-plane Pod ever runs.',
          },
          {
            id: 'b',
            label: 'kubelet exits on start, and init times out in wait-control-plane.',
            correct: true,
            explanation:
              'Correct. The warning does not stop kubeadm, but kubelet refuses to run on swap by default, so the control plane never comes up.',
          },
          {
            id: 'c',
            label: 'kubeadm disables swap automatically before starting kubelet.',
            correct: false,
            explanation: 'kubeadm does not change host settings; swapoff and fstab edits are your job.',
          },
        ],
      },
    ],
    parentAnchor: 'bootstrap-anatomy-what-kubeadm-builds',
    parentSectionTitle: 'Bootstrap Anatomy: What kubeadm Builds',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [INSTALL_KUBEADM, CONTAINER_RUNTIMES],
  },
  {
    id: 'cka-1-7-config-v1beta4',
    number: 3,
    title: 'Write kubeadm Config in v1beta4',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A reviewed configuration file records the Kubernetes version, control-plane endpoint, pod subnet and certificate validity in one place, and kubeadm stores the ClusterConfiguration in the kubeadm-config ConfigMap for later join and upgrade runs. kubeadm 1.37 accepts only the kubeadm.k8s.io/v1beta4 API. The v1beta3 API, deprecated since 1.31, was removed: a v1beta3 file fails with an error telling you to convert it with kubeadm config migrate, using an older kubeadm that still reads it. A kubeadm.k8s.io/v1 API exists in the 1.37 binary only as an experimental placeholder. In v1beta4, component extraArgs are a list of name and value pairs, and certificateValidityPeriod (one year by default) and caCertificateValidityPeriod (ten years) set certificate lifetimes.',
    workedExample: {
      title: 'Generate, validate, then use a config',
      language: 'bash',
      code: [
        'kubeadm config print init-defaults > kubeadm-config.yaml   # apiVersion: kubeadm.k8s.io/v1beta4',
        'kubeadm config validate --config kubeadm-config.yaml',
        'sudo kubeadm init --config kubeadm-config.yaml',
        'kubectl -n kube-system get configmap kubeadm-config -o jsonpath="{.data.ClusterConfiguration}"',
      ].join('\n'),
      takeaway: 'Validate the file before init, and read the stored ClusterConfiguration when you need to know what was really used.',
    },
    checks: [
      {
        id: 'cka-1-7-config-v1beta4-q1',
        prompt: 'An old runbook ships a kubeadm.k8s.io/v1beta3 config file. What happens with kubeadm 1.37?',
        options: [
          {
            id: 'a',
            label: 'kubeadm converts it silently and continues.',
            correct: false,
            explanation: 'kubeadm 1.37 no longer reads v1beta3, so there is nothing to convert in place.',
          },
          {
            id: 'b',
            label: 'kubeadm stops with an old-API error; migrate the file with an older kubeadm, then validate it.',
            correct: true,
            explanation:
              'Correct. The error names the old API and kubeadm config migrate; a kubeadm from 1.31 to 1.36 can still read v1beta3 and write v1beta4.',
          },
          {
            id: 'c',
            label: 'kubeadm prints a deprecation warning and uses the file.',
            correct: false,
            explanation: 'That was the behavior while v1beta3 was only deprecated; in 1.37 it is removed.',
          },
        ],
      },
    ],
    parentAnchor: 'initialize-the-control-plane-and-install-networking',
    parentSectionTitle: 'Initialize the Control Plane and Install Networking',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [KUBEADM_CONFIG_V1BETA4, KUBEADM_CONFIG, CREATE_CLUSTER],
  },
  {
    id: 'cka-1-7-join-trust',
    number: 4,
    title: 'Join Nodes: Token for Access, Hash for Trust',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A join command carries two pieces of trust. The bootstrap token lets the new node authenticate for its first registration; it expires 24 hours after creation by default. The --discovery-token-ca-cert-hash pins the cluster CA public key, so the node refuses an endpoint signed by another CA. An expired token is normal: run kubeadm token create --print-join-command on the control plane for a fresh command, and delete tokens you no longer need. Joining another control-plane node also needs the shared CA keys: kubeadm init --upload-certs, or later kubeadm init phase upload-certs --upload-certs, stores them encrypted in the kubeadm-certs Secret and prints a certificate key, valid for two hours, that the node passes with --control-plane --certificate-key.',
    workedExample: {
      title: 'Fresh join commands',
      language: 'bash',
      code: [
        'kubeadm token list',
        'kubeadm token create --ttl 2h --print-join-command',
        '# kubeadm join <endpoint>:6443 --token <id>.<secret> --discovery-token-ca-cert-hash sha256:<hash>',
        'sudo kubeadm init phase upload-certs --upload-certs        # prints a new certificate key',
        'kubeadm token create --print-join-command --certificate-key <key>',
      ].join('\n'),
      takeaway: 'Generate join commands when you need them; never keep an old one around as the plan.',
    },
    checks: [
      {
        id: 'cka-1-7-join-trust-q1',
        prompt: 'Why does a worker join command include a CA hash when it already has a valid token?',
        options: [
          {
            id: 'a',
            label: 'The hash lets the worker verify it is talking to the intended cluster before trusting it.',
            correct: true,
            explanation:
              'Correct. The token authenticates the node to the cluster; the hash authenticates the cluster to the node.',
          },
          {
            id: 'b',
            label: 'The hash extends the token lifetime beyond 24 hours.',
            correct: false,
            explanation: 'Token lifetime is set by its TTL; the hash is derived from the CA public key and never expires on its own.',
          },
          {
            id: 'c',
            label: 'The hash lets the worker join as a control-plane node.',
            correct: false,
            explanation: 'Control-plane joins add --control-plane and a certificate key; the hash is the same for every join.',
          },
        ],
      },
    ],
    parentAnchor: 'join-nodes-and-protect-bootstrap-trust',
    parentSectionTitle: 'Join Nodes and Protect Bootstrap Trust',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [KUBEADM_JOIN, KUBEADM_TOKEN],
  },
  {
    id: 'cka-1-7-static-pod-ownership',
    number: 5,
    title: 'The Manifest File Owns a Static Pod',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'kubeadm runs kube-apiserver, kube-controller-manager, kube-scheduler and local etcd as static Pods: kubelet reads their manifests from /etc/kubernetes/manifests and runs them without the API server or the scheduler. What kubectl shows is a mirror Pod, a read-only copy kubelet publishes. Deleting the mirror Pod only replaces the API object, with a new UID, while the container keeps running. To stop, restart or reconfigure a control-plane component, change the file: edit it, or move it out of the directory and back. Keep backups outside the watched directory, because kubelet treats every file there that does not start with a dot as a manifest. When the API server is down, kubelet logs, crictl and these files still work.',
    workedExample: {
      title: 'Restart the scheduler the right way',
      language: 'bash',
      code: [
        'sudo crictl ps --name kube-scheduler -q          # note the container ID',
        'sudo mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/',
        '# wait until the mirror Pod is gone: kubelet stopped the container',
        'sudo mv /etc/kubernetes/kube-scheduler.yaml /etc/kubernetes/manifests/',
        'sudo crictl ps --name kube-scheduler -q          # a new container ID',
      ].join('\n'),
      takeaway: 'kubectl shows a static Pod; only the file on the node controls it.',
    },
    checks: [
      {
        id: 'cka-1-7-static-pod-ownership-q1',
        prompt: 'You run kubectl delete pod kube-apiserver-cp1 -n kube-system and the Pod reappears. What happened to the container?',
        options: [
          {
            id: 'a',
            label: 'It restarted and reloaded its flags.',
            correct: false,
            explanation: 'Only the mirror object was recreated. The container was never stopped.',
          },
          {
            id: 'b',
            label: 'Nothing: kubelet recreated the mirror Pod, and the same container keeps running.',
            correct: true,
            explanation: 'Correct. The manifest file did not change, so kubelet had no reason to touch the running container.',
          },
          {
            id: 'c',
            label: 'A Deployment controller created a replacement Pod on another node.',
            correct: false,
            explanation: 'Static Pods have no controller in the API; they are bound to the node whose kubelet reads the file.',
          },
        ],
      },
    ],
    parentAnchor: 'static-pods-files-certificates-and-etcd',
    parentSectionTitle: 'Static Pods, Files, Certificates, and etcd',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [STATIC_PODS],
  },
  {
    id: 'cka-1-7-certificates',
    number: 6,
    title: 'Renew Certificates, Then Make Components Load Them',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubeadm signs leaf certificates for one year and CA certificates for ten years by default. kubeadm certs check-expiration lists both, with a residual time for each certificate and for the kubeconfig files that embed client certificates. kubeadm upgrade apply and kubeadm upgrade node renew the leaf certificates on that node unless you pass --certificate-renewal=false, so a cluster upgraded every year rarely reaches expiry. kubeadm certs renew writes new files, but running static Pods keep the old certificates until they restart, so cycle each manifest out of /etc/kubernetes/manifests and back. Renewal also rewrites admin.conf, so recopy it into your kubeconfig. kubelet rotates its own client certificate, and kubeadm cannot renew the CA certificates this way.',
    workedExample: {
      title: 'Renew and reload',
      language: 'bash',
      code: [
        'sudo kubeadm certs check-expiration',
        'sudo kubeadm certs renew all',
        '# restart each control-plane static Pod: move its manifest out, wait, move it back',
        'sudo cp /etc/kubernetes/admin.conf $HOME/.kube/config',
        'sudo kubeadm certs check-expiration',
      ].join('\n'),
      takeaway: 'Renewal changes files; only a restart changes what the running components serve.',
    },
    checks: [
      {
        id: 'cka-1-7-certificates-q1',
        prompt: 'After kubeadm certs renew all, clients still see the old API server certificate. What was missed?',
        options: [
          {
            id: 'a',
            label: 'Restarting the kube-apiserver static Pod so it loads the new files.',
            correct: true,
            explanation: 'Correct. The process keeps the certificate it loaded at start until kubelet restarts the static Pod.',
          },
          {
            id: 'b',
            label: 'Renewing the cluster CA first.',
            correct: false,
            explanation: 'The CA is valid for ten years by default and was not the problem; the serving certificate file is already new.',
          },
          {
            id: 'c',
            label: 'Running kubeadm token create.',
            correct: false,
            explanation: 'Bootstrap tokens are for joining nodes and have nothing to do with serving certificates.',
          },
        ],
      },
    ],
    parentAnchor: 'static-pods-files-certificates-and-etcd',
    parentSectionTitle: 'Static Pods, Files, Certificates, and etcd',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [KUBEADM_CERTS],
  },
  {
    id: 'cka-1-7-etcd-snapshot',
    number: 7,
    title: 'Snapshot etcd with etcdctl, Check It with etcdutl',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubeadm 1.37 deploys etcd 3.7.0 by default, and two habits from older guides no longer apply. Drop the ETCDCTL_API=3 prefix: the v3 API has been the etcdctl default since etcd 3.4, and since 3.6 etcdctl has no other API, so it only logs the variable as unrecognized. Use the right tool for each step: etcdctl snapshot save talks to a live member over TLS, while snapshot status and snapshot restore, which work on a file, exist only in etcdutl since etcd 3.6. Pass the etcd CA, not the cluster CA, plus a client certificate it signed, such as the healthcheck-client pair kubeadm creates. A restore writes a new data directory, which the etcd static Pod manifest must then point at.',
    workedExample: {
      title: 'Save and check a snapshot on a stacked kubeadm control plane',
      language: 'bash',
      code: [
        'sudo etcdctl --endpoints=https://127.0.0.1:2379 \\',
        '  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\',
        '  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \\',
        '  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \\',
        '  snapshot save /var/backups/etcd-snapshot.db',
        'sudo etcdutl snapshot status /var/backups/etcd-snapshot.db --write-out=table',
      ].join('\n'),
      takeaway: 'A snapshot you have not checked with etcdutl is a hope, not a backup.',
    },
    checks: [
      {
        id: 'cka-1-7-etcd-snapshot-q1',
        prompt: 'Which command checks a saved snapshot file on a cluster running etcd 3.7?',
        options: [
          {
            id: 'a',
            label: 'ETCDCTL_API=3 etcdctl snapshot status snapshot.db',
            correct: false,
            explanation: 'etcdctl lost snapshot status in etcd 3.6, and the variable is ignored anyway.',
          },
          {
            id: 'b',
            label: 'etcdutl snapshot status snapshot.db --write-out=table',
            correct: true,
            explanation: 'Correct. Commands that work on a snapshot file, status and restore, live in etcdutl.',
          },
          {
            id: 'c',
            label: 'etcdctl snapshot save --check snapshot.db',
            correct: false,
            explanation: 'There is no --check flag; save creates a new snapshot from a live member.',
          },
        ],
      },
    ],
    parentAnchor: 'static-pods-files-certificates-and-etcd',
    parentSectionTitle: 'Static Pods, Files, Certificates, and etcd',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [ETCD_OPERATIONS],
  },
  {
    id: 'cka-1-7-upgrade-order',
    number: 8,
    title: 'Upgrade One Minor at a Time, Control Plane First',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubeadm upgrades move one minor version at a time: it refuses a target more than one minor above the cluster, and a target newer than its own version. Because pkgs.k8s.io has one repository per minor, point the package repository at the new minor first, then upgrade the kubeadm package. On the first control-plane node run kubeadm upgrade plan and kubeadm upgrade apply; on every other control-plane node run kubeadm upgrade node. Only when every API server runs the target do kubelets move: drain one node, upgrade kubelet and kubectl, restart kubelet, uncordon it. Workers run kubeadm upgrade node before their kubelet upgrade. Take and check an etcd snapshot first; upgrade apply also renews the node leaf certificates.',
    workedExample: {
      title: 'First control-plane node, one minor forward',
      language: 'bash',
      code: [
        '# repository line now points at the next minor; then:',
        "sudo apt-get install -y kubeadm='<target>-*'",
        'sudo kubeadm upgrade plan',
        'sudo kubeadm upgrade apply v<target>',
        'kubectl drain <node> --ignore-daemonsets',
        "sudo apt-get install -y kubelet='<target>-*' kubectl='<target>-*'",
        'sudo systemctl daemon-reload && sudo systemctl restart kubelet',
        'kubectl uncordon <node>',
      ].join('\n'),
      takeaway: 'kubeadm package first, every API server next, kubelets last, one node at a time.',
    },
    checks: [
      {
        id: 'cka-1-7-upgrade-order-q1',
        prompt: 'A cluster must move two minor versions forward. What is the supported path?',
        options: [
          {
            id: 'a',
            label: 'Install the newest kubeadm and run kubeadm upgrade apply with the final version.',
            correct: false,
            explanation: 'kubeadm rejects a target more than one minor above the current control plane.',
          },
          {
            id: 'b',
            label: 'Run the whole procedure twice, one minor each time, including every kubelet.',
            correct: true,
            explanation: 'Correct. kube-apiserver must not skip a minor, so each step completes before the next begins.',
          },
          {
            id: 'c',
            label: 'Upgrade all kubelets first, then the control plane in one jump.',
            correct: false,
            explanation: 'A kubelet must never be newer than the API servers it talks to, so the control plane always goes first.',
          },
        ],
      },
    ],
    parentAnchor: 'static-pods-files-certificates-and-etcd',
    parentSectionTitle: 'Static Pods, Files, Certificates, and etcd',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [KUBEADM_UPGRADE],
  },
  {
    id: 'cka-1-7-drain-reset',
    number: 9,
    title: 'Drain for Maintenance, Reset Only to Tear Down',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Cordon stops new Pods from landing on a node; drain also evicts the Pods that can move, through the eviction API and PodDisruptionBudgets. Drain needs --ignore-daemonsets to proceed past DaemonSet Pods, --delete-emptydir-data to accept losing emptyDir data, and --force only for Pods without a controller. It has no time limit by default, so add --timeout. After maintenance, check that the node is Ready and uncordon it. kubeadm reset is for teardown or rebuild: it removes the local etcd member, stops kubelet, deletes /var/lib/kubelet, the Kubernetes containers, the manifests, pki and the kubeconfig files in /etc/kubernetes. It leaves CNI configuration, packet-filter rules and kubeconfig files such as $HOME/.kube/config.',
    workedExample: {
      title: 'Maintenance, then decommission',
      language: 'bash',
      code: [
        'kubectl drain node2 --ignore-daemonsets --delete-emptydir-data --timeout=10m',
        '# ... maintenance, reboot, node Ready again ...',
        'kubectl uncordon node2',
        '# decommission instead:',
        'kubectl delete node node2',
        'sudo kubeadm reset            # on node2; then clean /etc/cni/net.d and kube-proxy rules',
      ].join('\n'),
      takeaway: 'Use the least destructive command that fixes the contract; reset throws away evidence.',
    },
    checks: [
      {
        id: 'cka-1-7-drain-reset-q1',
        prompt: 'After kubeadm reset on a worker, which item still needs manual cleanup?',
        options: [
          {
            id: 'a',
            label: '/etc/kubernetes/kubelet.conf',
            correct: false,
            explanation: 'reset deletes the kubeconfig files in /etc/kubernetes, kubelet.conf included.',
          },
          {
            id: 'b',
            label: 'The CNI configuration in /etc/cni/net.d',
            correct: true,
            explanation: 'Correct. reset prints a reminder that it does not clean CNI configuration, filtering rules or other kubeconfig files.',
          },
          {
            id: 'c',
            label: '/var/lib/kubelet',
            correct: false,
            explanation: 'reset unmounts and deletes the kubelet directory after stopping kubelet.',
          },
        ],
      },
    ],
    parentAnchor: 'node-maintenance-reset-and-recovery',
    parentSectionTitle: 'Node Maintenance, Reset, and Recovery',
    labId: CKA_MODULE_1_7_LAB_ID,
    labUrl: CKA_MODULE_1_7_LAB_URL,
    sources: [SAFELY_DRAIN, KUBEADM_RESET],
  },
];

export const CKA_MODULE_1_7_PACK: DailyPack = {
  id: 'cka-module-1.7',
  title: 'CKA kubeadm Basics',
  subtitle:
    'Nine 3–5 minute units from CKA Module 1.7 — init phases and host preparation, v1beta4 config, join trust, static Pods, certificates, etcd snapshots, one-minor upgrades, and drain versus reset.',
  parentModulePath: CKA_MODULE_1_7_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_1_7_PARENT_TITLE,
  labId: CKA_MODULE_1_7_LAB_ID,
  labUrl: CKA_MODULE_1_7_LAB_URL,
  units: CKA_MODULE_1_7_UNITS,
};
