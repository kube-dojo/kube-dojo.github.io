/**
 * Daily Dojo pack: eight units derived from CKA Module 3.7 (CNI & Cluster Networking),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_3_7_PARENT_PATH = '/k8s/cka/part3-services-networking/module-3.7-cni/';
export const CKA_MODULE_3_7_PARENT_TITLE = 'Module 3.7: CNI & Cluster Networking';
export const CKA_MODULE_3_7_LAB_ID = 'cka-3.7-cni';
export const CKA_MODULE_3_7_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.7-cni';

const NETWORK_MODEL = {
  title: 'Kubernetes Docs: The Kubernetes network model',
  url: 'https://kubernetes.io/docs/concepts/services-networking/#the-kubernetes-network-model',
};
const CLUSTER_NETWORKING = {
  title: 'Kubernetes Docs: Cluster Networking',
  url: 'https://kubernetes.io/docs/concepts/cluster-administration/networking/',
};
const NETWORK_PLUGINS = {
  title: 'Kubernetes Docs: Network Plugins',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/',
};
const KUBEADM_POD_NETWORK = {
  title: 'Kubernetes Docs: Installing a Pod network add-on (kubeadm)',
  url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/#pod-network',
};
const KUBEADM_TROUBLESHOOTING = {
  title: 'Kubernetes Docs: Troubleshooting kubeadm',
  url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/',
};
const KUBEADM_CONFIG_V1BETA4 = {
  title: 'Kubernetes Docs: kubeadm Configuration (v1beta4)',
  url: 'https://kubernetes.io/docs/reference/config-api/kubeadm-config.v1beta4/',
};
const EXTEND_SERVICE_RANGES = {
  title: 'Kubernetes Docs: Extend Service IP Ranges',
  url: 'https://kubernetes.io/docs/tasks/network/extend-service-ip-ranges/',
};
const NETWORK_POLICIES = {
  title: 'Kubernetes Docs: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};
const VIRTUAL_IPS = {
  title: 'Kubernetes Docs: Virtual IPs and Service Proxies',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/',
};
const NFTABLES_MODE = {
  title: 'Kubernetes Docs: nftables proxy mode',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables',
};
const KUBE_PROXY_CONFIG = {
  title: 'Kubernetes Docs: kube-proxy Configuration (v1alpha1)',
  url: 'https://kubernetes.io/docs/reference/config-api/kube-proxy-config.v1alpha1/',
};
const KIND_KUBE_PROXY_MODE = {
  title: 'kind Docs: kube-proxy mode',
  url: 'https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode',
};
const POD_DNS_POLICY = {
  title: "Kubernetes Docs: Pod's DNS Policy",
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy',
};
const POD_API = {
  title: 'Kubernetes API Reference: Pod',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/',
};

export const CKA_MODULE_3_7_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-3-7-network-model-owners',
    number: 1,
    title: 'One Network Model, Several Owners',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Kubernetes promises a flat pod network: every pod gets its own cluster-wide unique IP, pods reach each other without NAT, and the address a pod sees for itself is the address others use. Kubernetes does not implement that promise itself. The network plugin (CNI) attaches each pod sandbox, assigns its IP through an IPAM plugin, and routes traffic between nodes. kube-controller-manager can hand each node a Pod CIDR slice. The API server allocates Service ClusterIPs, kube-proxy (or a plugin that replaces it) turns those virtual IPs into rules that reach real pods, and CoreDNS resolves Service names. NetworkPolicy is enforced only by a plugin, or a controller beside it, that implements it. When something breaks, name the owner of the layer that failed before you change anything.',
    workedExample: {
      title: 'Map each symptom to its owner',
      language: 'text',
      code: [
        'Pod has no IP                      -> CNI plugin and its IPAM',
        'Pods on two nodes cannot talk      -> CNI routing or overlay',
        'Pod IP works, ClusterIP fails      -> EndpointSlices, kube-proxy',
        'ClusterIP works, name fails        -> CoreDNS, resolver config',
        'Policy has no effect               -> plugin enforcement',
      ].join('\n'),
      takeaway: 'Each layer has one owner; prove the lower layer before blaming the one above it.',
    },
    checks: [
      {
        id: 'cka-3-7-network-model-owners-q1',
        prompt: 'A pod resolves a Service name to its ClusterIP, can reach a backend pod IP directly, but times out on the ClusterIP. Which owner do you investigate first?',
        options: [
          {
            id: 'a',
            label: 'The CNI plugin, because a timeout means packets are dropped between nodes.',
            correct: false,
            explanation: 'The direct pod IP test already passed, so pod-to-pod routing works for this path.',
          },
          {
            id: 'b',
            label: 'The Service layer: EndpointSlices, then kube-proxy and its node rules.',
            correct: true,
            explanation:
              'Correct. DNS and pod routing are proven; what remains is translating the ClusterIP to a ready endpoint.',
          },
          {
            id: 'c',
            label: 'CoreDNS, because names are involved in every Service request.',
            correct: false,
            explanation: 'The name already resolved to the right ClusterIP, so CoreDNS did its job.',
          },
        ],
      },
    ],
    parentAnchor: 'kubernetes-network-model-and-cni-responsibilities',
    parentSectionTitle: 'Kubernetes Network Model and CNI Responsibilities',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [NETWORK_MODEL, CLUSTER_NETWORKING],
  },
  {
    id: 'cka-3-7-runtime-cni-handoff',
    number: 2,
    title: 'The Runtime, Not the Kubelet, Runs CNI',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'When the kubelet needs a pod, it asks the container runtime for a sandbox. The runtime (containerd or CRI-O) creates the network namespace and runs the CNI plugin chain with ADD. Since Kubernetes 1.24 the kubelet has no CNI flags; the runtime reads configuration from /etc/cni/net.d and plugin binaries from /opt/cni/bin by default, and by default loads only the first configuration file in file-name order, so a leftover file with a lower name can win. The CNI specification, version 1.1.0, defines ADD, DEL, CHECK, STATUS, GC and VERSION; STATUS reports whether a plugin can accept ADD, and GC lets the runtime clean up leaked attachments. A .conflist chains plugins: kind writes 10-kindnet.conflist with ptp (veth plus host-local IPAM) and portmap (hostPort support).',
    workedExample: {
      title: 'Read what the runtime will load on a node',
      language: 'bash',
      code: [
        '# On the node',
        'ls /etc/cni/net.d/        # 10-kindnet.conflist on a kind node',
        'ls /opt/cni/bin/          # host-local  loopback  portmap  ptp',
        'cat /etc/cni/net.d/10-kindnet.conflist',
        '# "plugins": [ { "type": "ptp", "ipam": { "type": "host-local", ... } },',
        '#              { "type": "portmap", "capabilities": { "portMappings": true } } ]',
      ].join('\n'),
      takeaway: 'Look for CNI settings in the runtime and the node files, never in kubelet flags.',
    },
    checks: [
      {
        id: 'cka-3-7-runtime-cni-handoff-q1',
        prompt: 'A node has 10-calico.conflist and a leftover 05-old.conflist in /etc/cni/net.d. New pods get addresses from an unexpected range. Why?',
        options: [
          {
            id: 'a',
            label: 'The kubelet merges every file in the directory and the old pool wins.',
            correct: false,
            explanation: 'The kubelet does not read CNI configuration at all since 1.24; the runtime does.',
          },
          {
            id: 'b',
            label: 'The runtime loads the first configuration in file-name order, which is the leftover file.',
            correct: true,
            explanation:
              'Correct. containerd and CRI-O load one configuration by default, and 05-old sorts before 10-calico.',
          },
          {
            id: 'c',
            label: 'Calico reads the old file to keep backward compatibility.',
            correct: false,
            explanation: 'Plugins do not read other plugins’ files; the runtime decides which configuration runs.',
          },
        ],
      },
    ],
    parentAnchor: 'the-cni-contract-and-the-runtime-handoff',
    parentSectionTitle: 'The CNI Contract and the Runtime Handoff',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [NETWORK_PLUGINS, CLUSTER_NETWORKING],
  },
  {
    id: 'cka-3-7-no-cni-symptoms',
    number: 3,
    title: 'What a Cluster Without a Network Looks Like',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Right after kubeadm init, with no Pod network add-on installed, the runtime reports NetworkReady=false. The kubelet then marks the node NotReady, the node gets the not-ready taint, and ordinary pods, CoreDNS included, stay Pending. kubeadm documents this as expected: CoreDNS will not start before a network is installed. Host-networked pods such as kube-proxy can still run, because they do not need pod networking. A different symptom appears on a node that is Ready but whose plugin breaks: new pods are scheduled, then stay in ContainerCreating with no IP, and kubectl describe shows FailedCreatePodSandBox events carrying the plugin error. Application logs are empty in both cases, because no application container ever started.',
    workedExample: {
      title: 'Two symptoms, two causes',
      language: 'text',
      code: [
        '$ kubectl get nodes          # fresh kubeadm, no add-on',
        'NAME   STATUS     ...',
        'cp-1   NotReady   ...        # Ready=False: NetworkReady=false',
        '$ kubectl -n kube-system get pods -l k8s-app=kube-dns',
        'coredns-...   0/1   Pending  # expected until a network exists',
        '',
        '# Ready node, broken plugin:',
        'web-...       0/1   ContainerCreating   # event: FailedCreatePodSandBox',
      ].join('\n'),
      takeaway: 'Pending on NotReady nodes means no network yet; ContainerCreating with sandbox errors means a failing plugin.',
    },
    checks: [
      {
        id: 'cka-3-7-no-cni-symptoms-q1',
        prompt: 'After kubeadm init and two joins, all nodes are NotReady and CoreDNS is Pending. What do you do first?',
        options: [
          {
            id: 'a',
            label: 'Restart CoreDNS so it can retry its startup.',
            correct: false,
            explanation: 'CoreDNS is a pod that needs pod networking; restarting it changes nothing until a network exists.',
          },
          {
            id: 'b',
            label: 'Install one Pod network add-on whose configuration matches the Pod CIDR.',
            correct: true,
            explanation: 'Correct. Without a network plugin the nodes cannot become Ready and CoreDNS cannot be scheduled.',
          },
        ],
      },
    ],
    parentAnchor: 'troubleshooting-workflow-and-worked-example',
    parentSectionTitle: 'Troubleshooting Workflow and Worked Example',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [KUBEADM_POD_NETWORK, KUBEADM_TROUBLESHOOTING],
  },
  {
    id: 'cka-3-7-cidr-plan',
    number: 4,
    title: 'Pod CIDR, Service CIDR, Node Pod CIDRs',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Three ranges must not overlap each other or the nodes’ own network. The Pod CIDR (kubeadm networking.podSubnet or --pod-network-cidr, no default) is what the network plugin hands to pods; when it is set, kubeadm starts kube-controller-manager with --allocate-node-cidrs=true and --cluster-cidr, and each node gets a slice in node.spec.podCIDRs, /24 by default for IPv4. The Service CIDR (networking.serviceSubnet or --service-cidr, default 10.96.0.0/12) feeds the API server’s --service-cluster-ip-range and appears as the ServiceCIDR object named kubernetes; you can add more ServiceCIDR objects to extend it. kubeadm in Kubernetes 1.37 uses the kubeadm.k8s.io/v1beta4 configuration API. kind defaults to 10.244.0.0/16 for pods and 10.96.0.0/16 for Services. The plugin’s own pool must agree with the Pod CIDR.',
    workedExample: {
      title: 'Read the plan from cluster state',
      language: 'bash',
      code: [
        "kubectl -n kube-system get configmap kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | grep -E 'podSubnet|serviceSubnet'",
        "kubectl get nodes -o custom-columns='NAME:.metadata.name,PODCIDRS:.spec.podCIDRs'",
        'kubectl get servicecidrs',
        '# kind: podSubnet 10.244.0.0/16, one /24 per node, ServiceCIDR kubernetes 10.96.0.0/16',
      ].join('\n'),
      takeaway: 'Read the ranges from kubeadm-config, the nodes and the ServiceCIDR objects instead of assuming defaults.',
    },
    checks: [
      {
        id: 'cka-3-7-cidr-plan-q1',
        prompt: 'Which object records the Pod range a single node may allocate from?',
        options: [
          {
            id: 'a',
            label: 'The Node’s spec.podCIDRs, filled by the controller manager’s node IPAM.',
            correct: true,
            explanation: 'Correct. With --allocate-node-cidrs=true, each node receives its slice of the cluster Pod CIDR there.',
          },
          {
            id: 'b',
            label: 'The ServiceCIDR object named kubernetes.',
            correct: false,
            explanation: 'ServiceCIDR holds Service ClusterIP ranges, which must not overlap the Pod CIDR.',
          },
          {
            id: 'c',
            label: 'The kube-proxy ConfigMap’s mode field.',
            correct: false,
            explanation: 'mode selects how kube-proxy programs Services; it allocates no addresses.',
          },
        ],
      },
    ],
    parentAnchor: 'cidr-configuration-and-networkpolicy-reality',
    parentSectionTitle: 'CIDR Configuration and NetworkPolicy Reality',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [KUBEADM_CONFIG_V1BETA4, EXTEND_SERVICE_RANGES],
  },
  {
    id: 'cka-3-7-routing-models',
    number: 5,
    title: 'Same Node, Other Node: Where Routing Starts',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Same-node traffic crosses two veth pairs and the node’s bridge or host routes; it never touches the physical network. Cross-node traffic adds the plugin’s routing model. An overlay (VXLAN, Geneve, IP-in-IP, WireGuard) wraps the pod packet in a node-to-node packet, so a blocked tunnel port or a too-small MTU breaks it. Native routing installs or announces routes to each node’s Pod CIDR, so a missing route breaks it. Cloud-native plugins give pods addresses from the cloud network. kind’s kindnet is the simplest native case: each node routes the other nodes’ Pod CIDRs through their InternalIP, and the ptp plugin adds one host route per local pod, with no bridge. Always record which node each test pod ran on, so you know which path a pass or a failure proved.',
    workedExample: {
      title: 'A kind worker’s route table',
      language: 'text',
      code: [
        '$ ip route            # inside the worker node container',
        'default via <Docker network gateway> dev eth0',
        '10.244.0.0/24 via <control-plane InternalIP> dev eth0   # kindnet',
        '10.244.1.4 dev veth1a2b3c4d scope host                  # ptp, one per pod',
        '10.244.1.5 dev veth5e6f7a8b scope host',
      ].join('\n'),
      takeaway: 'If same-node works and cross-node fails, look at the route or tunnel toward the remote Pod CIDR.',
    },
    checks: [
      {
        id: 'cka-3-7-routing-models-q1',
        prompt: 'Two pods on one node talk; the same client cannot reach a pod on another node. Both pods have IPs. What is the next check?',
        options: [
          {
            id: 'a',
            label: 'kube-proxy rules for the Service.',
            correct: false,
            explanation: 'The test used pod IPs, so no Service translation was involved.',
          },
          {
            id: 'b',
            label: 'The route or tunnel toward the remote node’s Pod CIDR, and the plugin agents on both nodes.',
            correct: true,
            explanation: 'Correct. Same-node success proves local attachment; the failing piece is between the nodes.',
          },
          {
            id: 'c',
            label: 'IPAM on the client’s node.',
            correct: false,
            explanation: 'Both pods already have addresses, so allocation succeeded.',
          },
        ],
      },
    ],
    parentAnchor: 'plugin-choices-ipam-and-cross-node-traffic',
    parentSectionTitle: 'Plugin Choices, IPAM, and Cross-Node Traffic',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [CLUSTER_NETWORKING, NETWORK_MODEL],
  },
  {
    id: 'cka-3-7-capability-axes',
    number: 6,
    title: 'Choose a Plugin by Capability, Not Reputation',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Plugin rosters and rankings change every few months; the questions you ask of a plugin do not. Place any plugin on six axes: routing model (overlay, native routes or BGP, cloud addressing), IPAM (node podCIDRs, the plugin’s own pools, or the cloud), NetworkPolicy enforcement (by the plugin or a controller beside it), kube-proxy replacement, encryption between nodes, and observability. Then match the axes to your requirements and to what the team can operate. The API server stores NetworkPolicies whether or not anything enforces them: flanneld alone does not, its Helm chart can deploy kube-network-policies beside it, and kind’s kindnet embeds that controller. Only a before-and-after traffic test proves enforcement. Keep product details in a dated snapshot and refresh it; teach and design on the axes.',
    workedExample: {
      title: 'Turn requirements into axes',
      language: 'text',
      code: [
        'Requirement                         Axis to check',
        'namespace isolation in month one -> NetworkPolicy enforcement (prove with traffic)',
        'network blocks UDP tunnels       -> routing model: native or cloud addressing',
        'many Services, fast updates      -> kube-proxy mode or replacement',
        'encrypt pod traffic on the wire  -> WireGuard or IPsec support',
      ].join('\n'),
      takeaway: 'Write down the axes a cluster needs; any plugin that meets them is a candidate.',
    },
    checks: [
      {
        id: 'cka-3-7-capability-axes-q1',
        prompt: 'Your NetworkPolicies on a Flannel-only cluster have no effect, and the selectors are correct. What is missing?',
        options: [
          {
            id: 'a',
            label: 'An enforcer: a policy controller beside Flannel or a plugin that enforces policy.',
            correct: true,
            explanation: 'Correct. flanneld provides networking only; the API stores policies that nothing enforces.',
          },
          {
            id: 'b',
            label: 'An apiVersion change to networking.k8s.io/v2.',
            correct: false,
            explanation: 'NetworkPolicy is served as networking.k8s.io/v1; the API version is not the problem.',
          },
        ],
      },
    ],
    parentAnchor: 'decision-framework',
    parentSectionTitle: 'Decision Framework',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [NETWORK_POLICIES, CLUSTER_NETWORKING],
  },
  {
    id: 'cka-3-7-kube-proxy-mode',
    number: 7,
    title: 'Which kube-proxy Mode, and How to Prove It',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'On Linux, kube-proxy runs in iptables mode when no mode is set. Since Kubernetes 1.37 it warns at startup without an explicit mode, because the default is planned to move to nftables, and kubeadm writes mode: iptables explicitly when you give none, as kind does too. nftables mode is generally available since 1.33 and needs Linux kernel 5.13 or later. ipvs mode is deprecated since 1.35 and is planned to be disabled by default and then removed; the old userspace mode is gone. Read the configured mode from the kube-proxy ConfigMap, then prove it on a node with the mode’s own tool: iptables-save, nft list table ip kube-proxy, or ipvsadm. A startup log line is a hint, not proof.',
    workedExample: {
      title: 'Configuration, then node state',
      language: 'bash',
      code: [
        "kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\\.conf}' | grep -E '^mode:'",
        '# mode: iptables',
        "iptables-save -t nat | grep 'default/web:80-80 cluster IP'   # on a node",
        '# -A KUBE-SERVICES -d 10.96.12.34/32 -p tcp -m comment',
        '#   --comment "default/web:80-80 cluster IP" ... -j KUBE-SVC-...',
      ].join('\n'),
      takeaway: 'The ConfigMap says what kube-proxy was told; the rule for your Service shows what it did.',
    },
    checks: [
      {
        id: 'cka-3-7-kube-proxy-mode-q1',
        prompt: 'A cluster still runs ipvs mode with thousands of Services. What do you plan, and what do you check first?',
        options: [
          {
            id: 'a',
            label: 'Stay on ipvs; it is the recommended high-scale mode.',
            correct: false,
            explanation: 'ipvs is deprecated and planned for removal, so staying only defers the change.',
          },
          {
            id: 'b',
            label: 'Move to nftables mode after confirming every node runs kernel 5.13 or later.',
            correct: true,
            explanation: 'Correct. nftables is generally available and built for large rule sets, with a kernel requirement.',
          },
          {
            id: 'c',
            label: 'Switch to userspace mode to reduce kernel load.',
            correct: false,
            explanation: 'The userspace mode was removed from kube-proxy.',
          },
        ],
      },
    ],
    parentAnchor: 'kube-proxy-services-dns-and-host-networking',
    parentSectionTitle: 'kube-proxy, Services, DNS, and Host Networking',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [VIRTUAL_IPS, NFTABLES_MODE, KUBE_PROXY_CONFIG, KIND_KUBE_PROXY_MODE],
  },
  {
    id: 'cka-3-7-host-network',
    number: 8,
    title: 'hostNetwork: Node Address, Node Ports, Node DNS',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A pod with hostNetwork: true joins the node’s network namespace: its pod IP is the node’s IP, and it competes for the node’s ports. For such a pod the API server sets each container port’s hostPort to its containerPort, so the scheduler’s NodePorts filter keeps a second pod that declares the same port off that node, Pending with “node(s) didn’t have free ports for the requested pod ports”. A process that listens on a port it never declared gets no such protection and fails to bind at runtime. DNS changes too: with the default ClusterFirst policy, a host-networked pod falls back to the node’s resolver and cannot resolve Service names. Set dnsPolicy: ClusterFirstWithHostNet when it needs cluster DNS. hostPort without hostNetwork keeps the pod’s own namespace and relies on the plugin’s port mapping.',
    workedExample: {
      title: 'A host-networked pod that needs cluster DNS',
      language: 'yaml',
      code: [
        'apiVersion: v1',
        'kind: Pod',
        'metadata:',
        '  name: node-agent',
        'spec:',
        '  hostNetwork: true',
        '  dnsPolicy: ClusterFirstWithHostNet',
        '  containers:',
        '  - name: agent',
        '    image: nginx:1.30',
        '    ports:',
        '    - containerPort: 80   # hostPort defaults to 80',
      ].join('\n'),
      takeaway: 'Declare the ports a host-networked pod uses, and set ClusterFirstWithHostNet when it must resolve Services.',
    },
    checks: [
      {
        id: 'cka-3-7-host-network-q1',
        prompt: 'A host-networked pod resolves public names but not kubernetes.default.svc.cluster.local. Which change fixes it?',
        options: [
          {
            id: 'a',
            label: 'Set dnsPolicy: ClusterFirstWithHostNet.',
            correct: true,
            explanation: 'Correct. Without it, ClusterFirst falls back to the node’s resolver, which knows no cluster names.',
          },
          {
            id: 'b',
            label: 'Add a hostPort for 53.',
            correct: false,
            explanation: 'hostPort maps ports into a pod; it does not change which resolver the pod uses.',
          },
        ],
      },
    ],
    parentAnchor: 'kube-proxy-services-dns-and-host-networking',
    parentSectionTitle: 'kube-proxy, Services, DNS, and Host Networking',
    labId: CKA_MODULE_3_7_LAB_ID,
    labUrl: CKA_MODULE_3_7_LAB_URL,
    sources: [POD_DNS_POLICY, POD_API],
  },
];

export const CKA_MODULE_3_7_PACK: DailyPack = {
  id: 'cka-module-3.7',
  title: 'CKA CNI & Cluster Networking',
  subtitle:
    'Eight 3–5 minute units from CKA Module 3.7 — layer owners, the runtime CNI handoff, a cluster without a network, the CIDR plan, routing models, choosing by capability, kube-proxy modes, and host networking.',
  parentModulePath: CKA_MODULE_3_7_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_3_7_PARENT_TITLE,
  labId: CKA_MODULE_3_7_LAB_ID,
  labUrl: CKA_MODULE_3_7_LAB_URL,
  units: CKA_MODULE_3_7_UNITS,
};
