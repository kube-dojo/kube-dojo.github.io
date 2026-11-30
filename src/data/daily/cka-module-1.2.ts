/**
 * Daily Dojo pack: seven units derived from CKA Module 1.2 (Extension Interfaces - CNI, CSI, CRI),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_1_2_PARENT_PATH = '/k8s/cka/part1-cluster-architecture/module-1.2-extension-interfaces/';
export const CKA_MODULE_1_2_PARENT_TITLE = 'Module 1.2: Extension Interfaces - CNI, CSI, CRI';
export const CKA_MODULE_1_2_LAB_ID = 'cka-1.2-extension-interfaces';
export const CKA_MODULE_1_2_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-1.2-extension-interfaces';

const CRI = {
  title: 'Kubernetes Docs: Container Runtime Interface (CRI)',
  url: 'https://kubernetes.io/docs/concepts/architecture/cri/',
};
const CONTAINER_RUNTIMES = {
  title: 'Kubernetes Docs: Container Runtimes',
  url: 'https://kubernetes.io/docs/setup/production-environment/container-runtimes/',
};
const CGROUPS = {
  title: 'Kubernetes Docs: About cgroup v2',
  url: 'https://kubernetes.io/docs/concepts/architecture/cgroups/',
};
const CRICTL = {
  title: 'Kubernetes Docs: Debugging Kubernetes nodes with crictl',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/',
};
const NETWORK_PLUGINS = {
  title: 'Kubernetes Docs: Network Plugins',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/',
};
const TAINTS = {
  title: 'Kubernetes Docs: Taints and Tolerations',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
};
const CREATE_CLUSTER_KUBEADM = {
  title: 'Kubernetes Docs: Creating a cluster with kubeadm',
  url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/',
};
const CSI_DRIVER_API = {
  title: 'Kubernetes Docs: CSIDriver v1 API',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/',
};
const CSI_NODE_API = {
  title: 'Kubernetes Docs: CSINode v1 API',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/',
};
const VOLUME_SNAPSHOTS = {
  title: 'Kubernetes Docs: Volume Snapshots',
  url: 'https://kubernetes.io/docs/concepts/storage/volume-snapshots/',
};
const REMOVED_VOLUME_TYPES = {
  title: 'Kubernetes Docs: Removed volume types',
  url: 'https://kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types',
};
const STORAGE_CLASSES = {
  title: 'Kubernetes Docs: Storage Classes',
  url: 'https://kubernetes.io/docs/concepts/storage/storage-classes/',
};

export const CKA_MODULE_1_2_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-1-2-which-contract',
    number: 1,
    title: 'Name the Contract That Should Have Completed',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Kubernetes core stores desired state, schedules Pods and runs controllers, then hands host-level work to three interfaces. The kubelet calls a container runtime over CRI, a gRPC API on a local socket, to create Pod sandboxes and containers. During sandbox creation the runtime, not the kubelet, executes CNI plugin binaries that give the Pod its interface, address and routes. CSI drivers provision, attach and mount volumes, driven by sidecar containers and the kubelet. When something waits, ask which contract should have completed next. An unscheduled Pod has not reached the kubelet yet. A scheduled Pod stuck creating its sandbox points at CRI or CNI. A Pod that fails to mount a bound claim points at the CSI node plugin. A claim that never binds points at the provisioner.',
    workedExample: {
      title: 'Turn three symptoms into three interfaces',
      language: 'text',
      code: [
        'Node NotReady: "container runtime network not ready"  -> CNI on that node',
        'Pod ContainerCreating: FailedCreatePodSandBox         -> CNI plugin chain or CRI runtime',
        'Pod ContainerCreating: FailedMount on one node        -> CSI node plugin on that node',
      ].join('\n'),
      takeaway:
        'Write the missing transition in one sentence before running commands: it names the interface and the logs to open.',
    },
    checks: [
      {
        id: 'cka-1-2-which-contract-q1',
        prompt: 'Which component executes the CNI plugin binaries when a new Pod sandbox is created?',
        options: [
          {
            id: 'a',
            label: 'The kubelet, through its --network-plugin flag.',
            correct: false,
            explanation: 'Those kubelet CNI flags were removed in 1.24 with dockershim; the kubelet no longer manages CNI at all.',
          },
          {
            id: 'b',
            label: 'The container runtime, during sandbox creation.',
            correct: true,
            explanation:
              'Correct. The kubelet asks the runtime over CRI to run the sandbox, and the runtime executes the CNI chain from its configuration directory.',
          },
          {
            id: 'c',
            label: 'The kube-scheduler, when it binds the Pod to a node.',
            correct: false,
            explanation: 'The scheduler only chooses a node. It never touches node networking or plugin binaries.',
          },
        ],
      },
    ],
    parentAnchor: 'part-1-the-plugin-architecture',
    parentSectionTitle: 'Part 1: The Plugin Architecture',
    labId: CKA_MODULE_1_2_LAB_ID,
    labUrl: CKA_MODULE_1_2_LAB_URL,
    sources: [CRI, NETWORK_PLUGINS],
  },
  {
    id: 'cka-1-2-runtime-identity',
    number: 2,
    title: 'Identify the Runtime the Kubelet Actually Uses',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Start from the node object, not from installed packages. The CONTAINER-RUNTIME column of kubectl get nodes -o wide shows what the kubelet reports from the runtime, such as containerd://2.3.4 on a kind 1.37 node. The kubelet speaks only version v1 of the CRI API: since Kubernetes 1.26 a runtime without v1 cannot register its node. It finds the runtime through containerRuntimeEndpoint; containerd listens on unix:///run/containerd/containerd.sock and CRI-O on unix:///var/run/crio/crio.sock. On a kubeadm 1.37 node that endpoint is in /var/lib/kubelet/instance-config.yaml. On the node, crictl talks to the same socket, read from /etc/crictl.yaml: crictl version proves the endpoint and the API version without the API server. Docker Engine is not a CRI runtime; dockershim was removed in 1.24.',
    workedExample: {
      title: 'From the node column to the runtime socket',
      language: 'bash',
      code: [
        'kubectl get nodes -o wide            # CONTAINER-RUNTIME: containerd://2.3.4',
        'sudo cat /etc/crictl.yaml            # runtime-endpoint: unix:///run/containerd/containerd.sock',
        'sudo crictl version                  # RuntimeName: containerd ... RuntimeApiVersion: v1',
        'sudo crictl ps                       # containers known to the runtime',
      ].join('\n'),
      takeaway:
        'If crictl cannot connect, compare its endpoint with the kubelet endpoint before declaring the runtime dead.',
    },
    checks: [
      {
        id: 'cka-1-2-runtime-identity-q1',
        prompt: 'On a node, docker ps prints an empty table, but kubectl shows Pods Running there. What do you check next?',
        options: [
          {
            id: 'a',
            label: 'Reinstall Docker Engine, because the containers have crashed.',
            correct: false,
            explanation: 'Nothing has crashed. Current nodes usually run containerd or CRI-O, which Docker cannot see.',
          },
          {
            id: 'b',
            label: 'The CONTAINER-RUNTIME column, then crictl ps against the CRI endpoint.',
            correct: true,
            explanation: 'Correct. The node column names the active runtime, and crictl lists containers through the same socket the kubelet uses.',
          },
        ],
      },
    ],
    parentAnchor: 'runtime-identity-and-the-cri-api',
    parentSectionTitle: 'Runtime Identity and the CRI API',
    labId: CKA_MODULE_1_2_LAB_ID,
    labUrl: CKA_MODULE_1_2_LAB_URL,
    sources: [CRI, CRICTL],
  },
  {
    id: 'cka-1-2-cgroup-driver',
    number: 3,
    title: 'The Runtime Decides the cgroup Driver',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The kubelet and the runtime must use the same cgroup driver: cgroupfs or systemd. The documentation recommends systemd when systemd is the init system and on cgroup v2. Since Kubernetes 1.34 the kubelet asks the runtime through the RuntimeConfig CRI call and adopts the driver the runtime reports, logging "Using cgroup driver setting received from the CRI runtime". Only runtimes without that call, specifically containerd 1.7 and older, make the kubelet fall back to its own cgroupDriver setting; the 1.37 changelog defers removing that fallback to 1.38. So on containerd 2.x the setting that decides is the runtime\'s, for example SystemdCgroup = true for containerd\'s runc runtime. Separately, cgroup v1 is deprecated since 1.35 and failCgroupV1 defaults to true, so a default kubelet will not start on a cgroup v1 host.',
    workedExample: {
      title: 'Prove which driver the kubelet adopted',
      language: 'bash',
      code: [
        'stat -fc %T /sys/fs/cgroup                         # cgroup2fs means cgroup v2',
        'sudo grep -i systemdcgroup /etc/containerd/config.toml',
        'sudo journalctl -u kubelet --no-pager | grep "cgroup driver setting received"',
      ].join('\n'),
      takeaway:
        'The kubelet log line is the proof. A wrong driver is fixed in the runtime configuration, not in the kubelet file.',
    },
    checks: [
      {
        id: 'cka-1-2-cgroup-driver-q1',
        prompt:
          'A node runs containerd 2.x with SystemdCgroup = true, and its kubelet file says cgroupDriver: cgroupfs. Which driver does the kubelet use?',
        options: [
          {
            id: 'a',
            label: 'cgroupfs, because the kubelet configuration file always wins.',
            correct: false,
            explanation: 'The kubelet file is only a fallback for runtimes that cannot answer the RuntimeConfig call.',
          },
          {
            id: 'b',
            label: 'systemd, because the kubelet adopts the driver containerd reports over CRI.',
            correct: true,
            explanation: 'Correct. containerd 2.x answers RuntimeConfig, and the kubelet logs the driver it received.',
          },
        ],
      },
    ],
    parentAnchor: 'cgroup-drivers-and-cgroup-v2',
    parentSectionTitle: 'cgroup Drivers and cgroup v2',
    labId: CKA_MODULE_1_2_LAB_ID,
    labUrl: CKA_MODULE_1_2_LAB_URL,
    sources: [CONTAINER_RUNTIMES, CGROUPS],
  },
  {
    id: 'cka-1-2-cni-node-files',
    number: 4,
    title: 'Read the CNI Files on the Node',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'CNI lives in three places on each node. Plugin binaries sit in /opt/cni/bin, configuration sits in /etc/cni/net.d, and the plugin agent usually runs as a DaemonSet, in kube-system or in its own namespace. With default settings containerd and CRI-O use the first configuration file in lexical order, so 05-flannel.conflist beats 10-calico.conflist and a stale file from an old install can select the wrong plugin chain. A conflist names plugins that run in order and a cniVersion; Kubernetes requires a plugin compatible with CNI spec v0.4.0 or later and recommends v1.0.0. Every sandbox also needs the loopback plugin for its lo interface. On a kind node you find 10-kindnet.conflist, written by kindnetd, chaining ptp with host-local IPAM and then portmap.',
    workedExample: {
      title: 'Match the agent to the file it wrote',
      language: 'bash',
      code: [
        'kubectl get daemonsets -A                 # find the CNI agent and its namespace',
        'ls /etc/cni/net.d/ /opt/cni/bin/          # on the node: config files and binaries',
        'cat /etc/cni/net.d/10-kindnet.conflist    # cniVersion, then ptp, host-local, portmap',
      ].join('\n'),
      takeaway: 'One intended file per node. Two files means the lexically first one wins, whatever the agents are.',
    },
    checks: [
      {
        id: 'cka-1-2-cni-node-files-q1',
        prompt:
          'A node holds 05-flannel.conflist and 10-calico.conflist, the cluster runs Calico, and new Pods fail with FailedCreatePodSandBox. What is the fix?',
        options: [
          {
            id: 'a',
            label: 'Remove the stale Flannel file so the runtime selects the Calico configuration.',
            correct: true,
            explanation: 'Correct. The runtime uses the lexically first file, so the Flannel chain runs until that file is gone.',
          },
          {
            id: 'b',
            label: 'Restart the API server so it re-reads the node network settings.',
            correct: false,
            explanation: 'The API server never reads CNI files. The runtime on that node does.',
          },
        ],
      },
    ],
    parentAnchor: 'cni-configuration-on-the-node',
    parentSectionTitle: 'CNI Configuration on the Node',
    labId: CKA_MODULE_1_2_LAB_ID,
    labUrl: CKA_MODULE_1_2_LAB_URL,
    sources: [NETWORK_PLUGINS],
  },
  {
    id: 'cka-1-2-network-not-ready',
    number: 5,
    title: 'Pending, ContainerCreating, or Running Without Traffic',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A CNI fault shows up in three shapes. With no usable configuration, the runtime reports NetworkReady=false, the kubelet sets the node Ready=False with "container runtime network not ready", and the node lifecycle controller adds the node.kubernetes.io/not-ready taint, so new Pods stay Pending. A Pod that tolerates that taint reaches the node but stays ContainerCreating with a NetworkNotReady event. With a configuration present but a failing plugin, such as a missing binary or exhausted addresses, Pods are scheduled and fail with FailedCreatePodSandBox. With networking set up but broken routes, encapsulation or policy, Pods are Running and traffic fails. Existing sandboxes keep their network when the configuration disappears. kubeadm installs no CNI, so after kubeadm init the node is NotReady and CoreDNS stays Pending.',
    workedExample: {
      title: 'Read the readiness message first',
      language: 'bash',
      code: [
        "kubectl get node <node> -o jsonpath='{.status.conditions[?(@.type==\"Ready\")].message}'",
        '# container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady',
        "kubectl get node <node> -o jsonpath='{range .spec.taints[*]}{.key}:{.effect} {end}'",
      ].join('\n'),
      takeaway: 'A NotReady node with a network message sends you to the CNI agent and files on that node, not to the control plane.',
    },
    checks: [
      {
        id: 'cka-1-2-network-not-ready-q1',
        prompt: 'Right after kubeadm init, the node is NotReady and CoreDNS is Pending. What is missing?',
        options: [
          {
            id: 'a',
            label: 'A Pod network add-on: kubeadm leaves the CNI plugin choice to you.',
            correct: true,
            explanation:
              'Correct. Without CNI the node reports the network as not ready and carries the not-ready taint, so CoreDNS cannot be scheduled.',
          },
          {
            id: 'b',
            label: 'A kube-scheduler restart, because Pending means the scheduler is stuck.',
            correct: false,
            explanation: 'The scheduler is working: it correctly refuses a node with an untolerated not-ready taint.',
          },
        ],
      },
    ],
    parentAnchor: 'when-the-network-is-not-ready',
    parentSectionTitle: 'When the Network Is Not Ready',
    labId: CKA_MODULE_1_2_LAB_ID,
    labUrl: CKA_MODULE_1_2_LAB_URL,
    sources: [CREATE_CLUSTER_KUBEADM, TAINTS],
  },
  {
    id: 'cka-1-2-csi-objects',
    number: 6,
    title: 'CSIDriver, CSINode and VolumeAttachment',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Kubernetes records CSI state in built-in storage.k8s.io/v1 objects, not CRDs. CSIDriver says how to treat a driver: whether it needs an attach step, whether it wants Pod information on mount, and whether to keep Pods off nodes where the driver is missing (preventPodSchedulingIfMissing, opt-in and false by default; alpha in 1.36, beta in 1.37 behind the default-on VolumeLimitScaling gate). CSINode, named after its node, lists the drivers registered there through the node-driver-registrar sidecar; the kubelet creates it even with no drivers, so DRIVERS 0 is normal on a lab cluster. VolumeAttachment records each attach for drivers that need one. The controller side, a Deployment or StatefulSet with sidecars such as external-provisioner and external-attacher, provisions and attaches. The node plugin DaemonSet mounts. A crashed controller blocks new claims and attaches; already mounted volumes keep working.',
    workedExample: {
      title: 'Registration evidence for a mount failure on one node',
      language: 'bash',
      code: [
        'kubectl get csidrivers',
        'kubectl describe csinode <node>      # is the driver registered on this node?',
        'kubectl get volumeattachments        # was the volume attached to this node?',
        'kubectl -n <driver-ns> logs <node-plugin-pod-on-that-node> -c <driver-container>',
      ].join('\n'),
      takeaway: 'Bound claim, failed mount on one node: start with that node\'s CSINode and node plugin, not the controller.',
    },
    checks: [
      {
        id: 'cka-1-2-csi-objects-q1',
        prompt: 'The CSI controller Pod crashes. Which operation keeps working until it recovers?',
        options: [
          {
            id: 'a',
            label: 'Provisioning a new PersistentVolumeClaim.',
            correct: false,
            explanation: 'Provisioning runs through the controller side, so new claims fail until it is back.',
          },
          {
            id: 'b',
            label: 'Reading and writing volumes that are already mounted.',
            correct: true,
            explanation: 'Correct. The mounts already exist on the nodes, so running Pods keep their data path.',
          },
        ],
      },
    ],
    parentAnchor: 'csi-objects-you-can-inspect',
    parentSectionTitle: 'CSI Objects You Can Inspect',
    labId: CKA_MODULE_1_2_LAB_ID,
    labUrl: CKA_MODULE_1_2_LAB_URL,
    sources: [CSI_DRIVER_API, CSI_NODE_API],
  },
  {
    id: 'cka-1-2-provisioners-snapshots',
    number: 7,
    title: 'Provisioners, Snapshots and Finished Migrations',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Read the StorageClass provisioner before opening any logs. Not every dynamic provisioner is a CSI driver: kind\'s default standard class names rancher.io/local-path, a provisioner that creates PersistentVolumes itself, so kubectl get csidrivers is empty while claims still bind. Its WaitForFirstConsumer binding mode holds a claim Pending until a Pod needs it, which is healthy. Snapshots are CSI-only and come in pieces: VolumeSnapshot, VolumeSnapshotContent and VolumeSnapshotClass are CRDs, and the distribution installs them with the snapshot controller, while each driver ships the csi-snapshotter sidecar. The move from in-tree storage plugins to CSI is complete: Portworx, the last one, was removed in 1.36. Old PVs of removed in-tree types work only because Kubernetes redirects them to the matching CSI driver, which must be installed.',
    workedExample: {
      title: 'Who owns this claim?',
      language: 'bash',
      code: [
        'kubectl get sc                            # PROVISIONER and VOLUMEBINDINGMODE',
        'kubectl describe pvc <claim>              # events: waiting for first consumer, or an error',
        "kubectl get pv <pv> -o jsonpath='{.spec.csi.driver}'   # empty when not a CSI volume",
        'kubectl get volumesnapshots -A            # fails if the distribution installed no CRDs',
      ].join('\n'),
      takeaway: 'The provisioner name tells you which component to debug; a missing snapshot API is a distribution gap, not a driver bug.',
    },
    checks: [
      {
        id: 'cka-1-2-provisioners-snapshots-q1',
        prompt: 'On a kind cluster, kubectl get csidrivers prints "No resources found", yet PVCs bind. Why?',
        options: [
          {
            id: 'a',
            label: 'The default StorageClass uses rancher.io/local-path, a provisioner that is not a CSI driver.',
            correct: true,
            explanation: 'Correct. local-path-provisioner watches claims and creates node-local PersistentVolumes without CSI.',
          },
          {
            id: 'b',
            label: 'The CSI drivers are hidden because CSIDriver is a CRD that kind does not install.',
            correct: false,
            explanation: 'CSIDriver is a built-in storage.k8s.io/v1 API. The list is empty because no CSI driver is installed.',
          },
        ],
      },
    ],
    parentAnchor: 'snapshots-migration-and-non-csi-provisioners',
    parentSectionTitle: 'Snapshots, Migration, and Non-CSI Provisioners',
    labId: CKA_MODULE_1_2_LAB_ID,
    labUrl: CKA_MODULE_1_2_LAB_URL,
    sources: [STORAGE_CLASSES, VOLUME_SNAPSHOTS, REMOVED_VOLUME_TYPES],
  },
];

export const CKA_MODULE_1_2_PACK: DailyPack = {
  id: 'cka-module-1.2',
  title: 'CKA Extension Interfaces',
  subtitle:
    'Seven 3–5 minute units from CKA Module 1.2 — CRI runtime identity and cgroup drivers, CNI files and readiness, CSI objects, provisioners and snapshots.',
  parentModulePath: CKA_MODULE_1_2_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_1_2_PARENT_TITLE,
  labId: CKA_MODULE_1_2_LAB_ID,
  labUrl: CKA_MODULE_1_2_LAB_URL,
  units: CKA_MODULE_1_2_UNITS,
};
