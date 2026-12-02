/**
 * Daily Dojo pack: nine units derived from CKA Module 5.5 (Network Troubleshooting), renewed for
 * Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_5_5_PARENT_PATH = '/k8s/cka/part5-troubleshooting/module-5.5-networking/';
export const CKA_MODULE_5_5_PARENT_TITLE = 'Module 5.5: Network Troubleshooting';
export const CKA_MODULE_5_5_LAB_ID = 'cka-5.5-networking';
export const CKA_MODULE_5_5_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-5.5-networking';

const DEBUG_SERVICE = {
  title: 'Kubernetes Docs: Debug Services',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
};
const DNS_FOR_SERVICES = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const DNS_DEBUGGING = {
  title: 'Kubernetes Docs: Debugging DNS Resolution',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const VIRTUAL_IPS = {
  title: 'Kubernetes Docs: Virtual IPs and Service Proxies',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/',
};
const NETWORK_POLICIES = {
  title: 'Kubernetes Docs: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};

export const CKA_MODULE_5_5_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-5-5-error-shapes',
    number: 1,
    title: 'Read the Shape of the Error First',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Network failures look alike until you keep the exact error. Separate name, route, translation and application response, and let the error text pick the layer. NXDOMAIN is a DNS answer: the name does not exist. A DNS timeout means no DNS answer arrived at all. Connection refused is also an answer: something rejected the port, either a backend with nothing listening or kube-proxy\'s reject rule for a Service with no endpoints. A TCP timeout usually means packets were dropped, by a NetworkPolicy, a firewall or a broken route. An HTTP 503 means the network delivered the request far enough for a proxy or application to reply. Write one sentence before you touch anything: source pod, destination, namespace, port and error.',
    workedExample: {
      title: 'One fault statement, three tests',
      language: 'bash',
      code: [
        '# frontend in shop times out calling orders on 8080. Which layer?',
        'kubectl -n shop exec frontend -- nslookup orders.shop.svc.cluster.local',
        'kubectl -n shop exec frontend -- wget -qO- --timeout=2 http://orders:8080',
        'kubectl -n shop exec frontend -- wget -qO- --timeout=2 http://<orders-pod-ip>:8080',
      ].join('\n'),
      takeaway:
        'The lookup proves only DNS. If the Pod IP answers and the Service does not, the problem sits between the ClusterIP and the endpoints.',
    },
    checks: [
      {
        id: 'cka-5-5-error-shapes-q1',
        prompt:
          'A client resolves a Service name, and wget to it fails immediately with "Connection refused". Which next step fits the evidence?',
        options: [
          {
            id: 'a',
            label: 'Restart the CoreDNS pods, because the problem mentions a Service name.',
            correct: false,
            explanation: 'DNS already answered. Restarting CoreDNS disturbs a layer that has been proven to work.',
          },
          {
            id: 'b',
            label: "Check the Service's EndpointSlices and its targetPort against the backend listener.",
            correct: true,
            explanation:
              'Correct. A refusal is an answer: either the Service has no ready endpoints, so kube-proxy rejects, or the backend has nothing on the target port.',
          },
          {
            id: 'c',
            label: 'Inspect CNI routes between nodes, because refused means packets were dropped.',
            correct: false,
            explanation: 'Dropped packets usually show as a timeout. A refusal means something received the packet and rejected it.',
          },
        ],
      },
    ],
    parentAnchor: 'networking-model-and-first-triage',
    parentSectionTitle: 'Networking Model and First Triage',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [DEBUG_SERVICE],
  },
  {
    id: 'cka-5-5-ephemeral-capture',
    number: 2,
    title: 'Capture Packets Inside the Target Pod',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'When the application image has no networking tools, attach an ephemeral debug container instead of rebuilding the image. Every container in a Pod shares the Pod\'s network namespace, so the debug container sees the same eth0 and the same traffic. The --target flag additionally shares one container\'s process namespace, which helps when you want to see its processes. Packet capture needs raw-socket privileges. The default profile, general, adds neither NET_ADMIN nor NET_RAW, so whether tcpdump works then depends on the runtime\'s defaults; ask for --profile=netadmin, which adds both. The --share-processes flag only applies with --copy-to, when kubectl debugs a copy of the Pod. Ask a precise question first, for example whether packets for port 8080 reach the Pod at all. Ephemeral containers stay in the Pod until it is deleted.',
    workedExample: {
      title: 'Do packets reach the backend?',
      language: 'bash',
      code: [
        'kubectl -n shop debug orders-7d9c4 -it --image=nicolaka/netshoot:v0.17 \\',
        '  --target=orders --profile=netadmin -- tcpdump -nni eth0 -c 10 port 8080',
      ].join('\n'),
      takeaway:
        'Packets arrive but no reply leaves: look at the listener. Nothing arrives: move back toward the Service, policy or CNI.',
    },
    checks: [
      {
        id: 'cka-5-5-ephemeral-capture-q1',
        prompt: 'tcpdump in a kubectl debug ephemeral container fails with a permission error. What fixes it?',
        options: [
          {
            id: 'a',
            label: 'Add --share-processes so the container joins the Pod network.',
            correct: false,
            explanation: '--share-processes applies only with --copy-to, and the ephemeral container already shares the Pod network namespace.',
          },
          {
            id: 'b',
            label: 'Run it again with --profile=netadmin, which adds NET_ADMIN and NET_RAW.',
            correct: true,
            explanation: 'Correct. The default general profile adds neither capability; netadmin adds both, which packet capture relies on.',
          },
        ],
      },
    ],
    parentAnchor: 'pod-to-pod-and-cni-checks',
    parentSectionTitle: 'Pod-to-Pod and CNI Checks',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [
      {
        title: 'Kubernetes Docs: kubectl debug',
        url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/',
      },
      {
        title: 'Kubernetes Docs: Debug Running Pods',
        url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
      },
    ],
  },
  {
    id: 'cka-5-5-busybox-nslookup',
    number: 3,
    title: 'A BusyBox NXDOMAIN Is Not Always DNS',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Pod\'s resolv.conf carries a search list (<namespace>.svc.cluster.local svc.cluster.local cluster.local) and options ndots:5. A C library resolver tries those search domains first for any name with fewer than five dots, so applications reach data.prod as data.prod.svc.cluster.local. BusyBox\'s nslookup is its own small DNS client: in the BusyBox 1.36 source it appends the search domains only to a name with no dot at all and ignores ndots. From a BusyBox pod, nslookup web works, nslookup web.shop returns NXDOMAIN, and wget http://web.shop still works because wget uses the C library resolver. So check with the fully qualified name first, and use a dnsutils Pod when you need resolver behaviour that matches your applications.',
    workedExample: {
      title: 'Same name, two tools',
      language: 'bash',
      code: [
        'kubectl -n shop exec client -- nslookup web.shop',
        '# ** server can\'t find web.shop: NXDOMAIN',
        'kubectl -n shop exec client -- nslookup web.shop.svc.cluster.local',
        '# Name: web.shop.svc.cluster.local  Address: 10.96.0.42',
      ].join('\n'),
      takeaway: 'The FQDN answer is the DNS proof. The NXDOMAIN came from the lookup tool, not from CoreDNS.',
    },
    checks: [
      {
        id: 'cka-5-5-busybox-nslookup-q1',
        prompt:
          'From a BusyBox pod, nslookup api.prod returns NXDOMAIN, but nslookup api.prod.svc.cluster.local returns an address. What do you conclude?',
        options: [
          {
            id: 'a',
            label: 'CoreDNS is serving a broken zone, so restart it.',
            correct: false,
            explanation: 'CoreDNS answered the FQDN correctly. Restarting it changes nothing about how the client built the query.',
          },
          {
            id: 'b',
            label: 'Cluster DNS works; BusyBox sent the dotted short name without applying the search list.',
            correct: true,
            explanation: 'Correct. BusyBox applies search domains only to names with no dot, so api.prod went to CoreDNS unchanged.',
          },
          {
            id: 'c',
            label: 'The Pod has the wrong nameserver in resolv.conf.',
            correct: false,
            explanation: 'The FQDN query reached the cluster DNS server and got an answer, so the nameserver is right.',
          },
        ],
      },
    ],
    parentAnchor: 'dns-and-coredns-checks',
    parentSectionTitle: 'DNS and CoreDNS Checks',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [DNS_FOR_SERVICES, DNS_DEBUGGING],
  },
  {
    id: 'cka-5-5-coredns-loop',
    number: 4,
    title: 'CoreDNS in CrashLoopBackOff: the Forwarding Loop',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Cluster DNS is the kube-dns Service in kube-system, backed by CoreDNS pods that still carry the label k8s-app=kube-dns for compatibility. If those pods crash, every lookup fails. A classic cause is a forwarding loop. The CoreDNS loop plugin sends a probe query to itself at startup; if the probe comes back more than twice, CoreDNS halts, Kubernetes restarts it, and the Pod ends in CrashLoopBackOff. The usual trigger is forward . /etc/resolv.conf on a node whose resolver file names a local stub such as systemd-resolved\'s 127.0.0.53, which sends queries straight back. The permanent fix is a real upstream: point the kubelet\'s resolvConf at the full resolver file, which kubeadm does automatically when it detects systemd-resolved, or forward to explicit upstream servers. Deleting the loop line only hides the problem.',
    workedExample: {
      title: 'Confirm the loop before editing',
      language: 'bash',
      code: [
        'kubectl -n kube-system get pods -l k8s-app=kube-dns',
        'kubectl -n kube-system logs -l k8s-app=kube-dns --previous | grep -i loop',
        "kubectl -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' | grep -n forward",
      ].join('\n'),
      takeaway: 'A loop message plus a forward to /etc/resolv.conf points at the node resolver file, not at CoreDNS replicas.',
    },
    checks: [
      {
        id: 'cka-5-5-coredns-loop-q1',
        prompt: 'CoreDNS logs say a loop was detected. Which change fixes the cause?',
        options: [
          {
            id: 'a',
            label: 'Scale CoreDNS to more replicas so one of them stays up.',
            correct: false,
            explanation: 'Every replica forwards the same way and halts the same way. More replicas do not change the upstream.',
          },
          {
            id: 'b',
            label: 'Remove the loop plugin from the Corefile.',
            correct: false,
            explanation: 'That only stops the detection. Queries still circle back, now without CoreDNS warning you.',
          },
          {
            id: 'c',
            label: 'Make CoreDNS forward to a real upstream, for example by fixing the kubelet resolvConf file.',
            correct: true,
            explanation: 'Correct. Once the upstream is not a local stub that returns to CoreDNS, the loop disappears.',
          },
        ],
      },
    ],
    parentAnchor: 'dns-and-coredns-checks',
    parentSectionTitle: 'DNS and CoreDNS Checks',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [
      DNS_DEBUGGING,
      {
        title: 'Kubernetes Docs: Customizing DNS Service',
        url: 'https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/',
      },
    ],
  },
  {
    id: 'cka-5-5-endpointslice-ready',
    number: 5,
    title: 'A Listed Endpoint Is Not a Ready Endpoint',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Read Service endpoints from EndpointSlices; the v1 Endpoints API has been deprecated since Kubernetes v1.33 and kubectl get endpoints now prints a warning. Select the slices with the label kubernetes.io/service-name. A selected Pod that has an IP is listed even while it is not Ready: its ready condition is false and kube-proxy sends it no new connections. The kubectl get table prints every address with no conditions, and <unset> when there are none. So a populated ENDPOINTS column does not prove a working backend. kubectl describe endpointslice, or -o yaml, shows Ready, Serving and Terminating for each endpoint. serving follows the Pod\'s Ready condition, and ready means serving and not terminating.',
    workedExample: {
      title: 'Addresses first, then conditions',
      language: 'bash',
      code: [
        'kubectl -n shop get endpointslice -l kubernetes.io/service-name=orders',
        '# orders-x7k2p   IPv4   8080   10.244.1.7,10.244.2.9',
        'kubectl -n shop describe endpointslice -l kubernetes.io/service-name=orders | grep -A 3 Conditions',
        '#   Conditions:',
        '#     Ready:  false',
      ].join('\n'),
      takeaway: 'Two addresses, no ready backend: look at readiness probes, not at kube-proxy.',
    },
    checks: [
      {
        id: 'cka-5-5-endpointslice-ready-q1',
        prompt:
          'kubectl get endpointslice shows two Pod IPs for a Service, yet clients get connection refused. What do you check next?',
        options: [
          {
            id: 'a',
            label: 'The endpoint conditions with kubectl describe endpointslice, because listed Pods may be not ready.',
            correct: true,
            explanation: 'Correct. The get table hides conditions; if every endpoint is Ready: false, kube-proxy has nowhere to send traffic.',
          },
          {
            id: 'b',
            label: 'Nothing on the Service side: two addresses prove the backends are serving.',
            correct: false,
            explanation: 'Addresses prove selection, not readiness. Not-ready Pods stay listed.',
          },
        ],
      },
    ],
    parentAnchor: 'service-translation-and-endpointslices',
    parentSectionTitle: 'Service Translation and EndpointSlices',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [ENDPOINT_SLICES, DEBUG_SERVICE],
  },
  {
    id: 'cka-5-5-refused-or-dropped',
    number: 6,
    title: 'No Endpoints Refuses; Local Traffic Policy Drops',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Why there is no backend decides what the client sees. With no endpoints at all, kube-proxy in its default iptables mode installs a REJECT rule for the Service, commented "<namespace>/<service> has no endpoints", so clients get an immediate connection refused. DNS still answers, because the record belongs to the Service, not to its Pods. Traffic policies give a quieter failure. With internalTrafficPolicy: Local, kube-proxy routes in-cluster traffic only to endpoints on the client\'s own node, ready ones or, when none is ready, serving-and-terminating ones, and drops it when that node has neither, so some nodes time out while others work. With externalTrafficPolicy: Local, a node with neither kind of local endpoint does not forward external traffic, and for a LoadBalancer Service, load balancers learn which nodes to skip from its healthCheckNodePort, which answers 200 only when kube-proxy is healthy and the node has a local ready endpoint, so a node that is only draining terminating endpoints already answers 503.',
    workedExample: {
      title: 'The reject rule on the node',
      language: 'bash',
      code: [
        'kubectl -n shop get endpointslice -l kubernetes.io/service-name=orders',
        '# ENDPOINTS column: <unset>',
        '# On the node (iptables mode):',
        "iptables-save -t filter | grep 'shop/orders has no endpoints'",
        '# -A KUBE-SERVICES ... "shop/orders has no endpoints" ... -j REJECT ...',
      ].join('\n'),
      takeaway: 'Refused from every client: check the selector. Timeouts from some nodes only: check the traffic policy and Pod placement.',
    },
    checks: [
      {
        id: 'cka-5-5-refused-or-dropped-q1',
        prompt:
          'Clients on node A reach a Service; clients on node B time out. The Service has internalTrafficPolicy: Local. What explains it?',
        options: [
          {
            id: 'a',
            label: 'Node B has no local endpoint for the Service, neither ready nor serving-and-terminating, so kube-proxy drops its in-cluster traffic.',
            correct: true,
            explanation: 'Correct. Local routes only to node-local endpoints (ready, or serving-and-terminating when none is ready) and drops traffic when the node has neither.',
          },
          {
            id: 'b',
            label: 'The Service selector is wrong.',
            correct: false,
            explanation: 'A wrong selector empties the endpoints for every client, and the symptom would be refusal everywhere.',
          },
        ],
      },
    ],
    parentAnchor: 'service-translation-and-endpointslices',
    parentSectionTitle: 'Service Translation and EndpointSlices',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [
      VIRTUAL_IPS,
      {
        title: 'Kubernetes Docs: Service Internal Traffic Policy',
        url: 'https://kubernetes.io/docs/concepts/services-networking/service-traffic-policy/',
      },
    ],
  },
  {
    id: 'cka-5-5-kube-proxy-modes',
    number: 7,
    title: 'Know Which kube-proxy Mode You Are Reading',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'kube-proxy watches Services and EndpointSlices and programs every node so a ClusterIP reaches an endpoint. Its mode decides which node tool shows the rules. On Linux the modes are iptables, nftables and ipvs. With no mode set, Kubernetes 1.37 uses iptables, and kube-proxy now warns when the mode is left unset, because a future release will make nftables the default. kubeadm writes mode: iptables when you choose none; kind also defaults to iptables. nftables mode has been GA since 1.33. ipvs mode has been deprecated since 1.35; the documentation plans to disable it by default in 1.40 and remove it in 1.43, so new clusters should not choose it. On kubeadm and kind clusters the setting lives in the kube-proxy ConfigMap.',
    workedExample: {
      title: 'Read the mode, then the rules',
      language: 'bash',
      code: [
        "kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\\.conf}' | grep -E '^mode:'",
        '# mode: iptables',
        'kubectl -n kube-system logs -l k8s-app=kube-proxy --tail=50',
      ].join('\n'),
      takeaway: 'Look for Service rules with iptables-save in iptables mode and with nft in nftables mode; reading the wrong one shows nothing.',
    },
    checks: [
      {
        id: 'cka-5-5-kube-proxy-modes-q1',
        prompt: 'You are building a new cluster on Kubernetes 1.37. Which kube-proxy mode choice matches the upstream direction?',
        options: [
          {
            id: 'a',
            label: 'ipvs, because it is the scalable mode.',
            correct: false,
            explanation: 'ipvs has been deprecated since 1.35 and is planned to be disabled by default in 1.40.',
          },
          {
            id: 'b',
            label: 'Set the mode explicitly, iptables or nftables, so an upgrade cannot change it silently.',
            correct: true,
            explanation: 'Correct. The default is iptables today and will move to nftables; the documentation recommends stating the mode.',
          },
        ],
      },
    ],
    parentAnchor: 'kube-proxy-modes-and-their-state',
    parentSectionTitle: 'kube-proxy Modes and Their State',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [VIRTUAL_IPS],
  },
  {
    id: 'cka-5-5-policy-direction',
    number: 8,
    title: 'NetworkPolicy Isolates One Direction at a Time',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Pod is isolated for ingress only when a policy that selects it lists Ingress in policyTypes, and for egress only when one lists Egress. The two are independent. Within one direction for one Pod, policies add up: if any applicable policy allows the traffic, it is allowed. A connection between two Pods needs both ends: egress allowed on the source and ingress allowed on the destination. Reply traffic for an allowed connection is allowed implicitly. The symptom follows the direction. An ingress-only deny on a server leaves DNS working and turns requests into timeouts. An egress deny on a client breaks name resolution first. Enforcement belongs to the network plugin: without it, policy objects are accepted and filter nothing.',
    workedExample: {
      title: 'Which side is isolated?',
      language: 'bash',
      code: [
        'kubectl -n shop get networkpolicy',
        "kubectl -n shop get networkpolicy -o custom-columns=NAME:.metadata.name,SELECTOR:.spec.podSelector,TYPES:.spec.policyTypes",
        'kubectl -n shop get pods --show-labels',
      ].join('\n'),
      takeaway: 'Match each policy\'s podSelector to the source or the destination, then read only the direction its policyTypes lists.',
    },
    checks: [
      {
        id: 'cka-5-5-policy-direction-q1',
        prompt:
          'A policy selects the web Pods with policyTypes: [Ingress] and no rules. A second policy for the same Pods allows TCP 80 from run=client. Can the client reach web on port 80?',
        options: [
          {
            id: 'a',
            label: 'No. The deny policy wins over the allow policy.',
            correct: false,
            explanation: 'NetworkPolicy has no deny rules that override allows; policies for one Pod and direction are additive.',
          },
          {
            id: 'b',
            label: 'Yes, if the client\'s own egress is not isolated, because the allow adds to the isolation.',
            correct: true,
            explanation: 'Correct. Ingress on web allows the client through the second policy, and the client needs egress allowed too.',
          },
        ],
      },
    ],
    parentAnchor: 'networkpolicy-direction-and-dns-egress',
    parentSectionTitle: 'NetworkPolicy Direction and DNS Egress',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [NETWORK_POLICIES],
  },
  {
    id: 'cka-5-5-dns-egress',
    number: 9,
    title: 'Allow DNS Egress, With Both Selectors in One Peer',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'As soon as a policy isolates a Pod for egress, its DNS queries to CoreDNS are blocked too, so the application reports a name error while nginx and CoreDNS are healthy. The narrow repair allows UDP and TCP port 53 to the CoreDNS Pods. Select their namespace with kubernetes.io/metadata.name, an immutable label the control plane sets on every namespace to its name, and the Pods with k8s-app: kube-dns. Put both selectors in the same to item: that means Pods with this label in this namespace. Written as two list items, the rule means any Pod in kube-system, or any Pod with that label in the policy\'s own namespace, which is broader than you meant. Pair the DNS rule with the application\'s own egress destinations.',
    workedExample: {
      title: 'One peer, two selectors',
      language: 'yaml',
      code: [
        'egress:',
        '- to:',
        '  - namespaceSelector:',
        '      matchLabels:',
        '        kubernetes.io/metadata.name: kube-system',
        '    podSelector:',
        '      matchLabels:',
        '        k8s-app: kube-dns',
        '  ports:',
        '  - protocol: UDP',
        '    port: 53',
        '  - protocol: TCP',
        '    port: 53',
      ].join('\n'),
      takeaway: 'No dash before podSelector: both selectors must match. A dash would make them two separate allowed peers.',
    },
    checks: [
      {
        id: 'cka-5-5-dns-egress-q1',
        prompt: 'After an egress default-deny, Pods can reach a known IP but cannot resolve any name. What is the right fix?',
        options: [
          {
            id: 'a',
            label: 'Delete the egress policy, because it broke DNS.',
            correct: false,
            explanation: 'That removes the security intent. The evidence points to one missing allow, not to a bad policy.',
          },
          {
            id: 'b',
            label: 'Add egress to the CoreDNS Pods on UDP and TCP 53, with both selectors in one peer.',
            correct: true,
            explanation: 'Correct. It restores name resolution and keeps every other destination denied.',
          },
          {
            id: 'c',
            label: 'Restart CoreDNS, because the lookups fail.',
            correct: false,
            explanation: 'CoreDNS is healthy; the client\'s own egress policy drops the queries before they arrive.',
          },
        ],
      },
    ],
    parentAnchor: 'networkpolicy-direction-and-dns-egress',
    parentSectionTitle: 'NetworkPolicy Direction and DNS Egress',
    labId: CKA_MODULE_5_5_LAB_ID,
    labUrl: CKA_MODULE_5_5_LAB_URL,
    sources: [NETWORK_POLICIES, DNS_DEBUGGING],
  },
];

export const CKA_MODULE_5_5_PACK: DailyPack = {
  id: 'cka-module-5.5',
  title: 'CKA Network Troubleshooting',
  subtitle:
    'Nine 3–5 minute units from CKA Module 5.5 — error shapes, packet capture, DNS and CoreDNS, EndpointSlices, kube-proxy and NetworkPolicy.',
  parentModulePath: CKA_MODULE_5_5_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_5_5_PARENT_TITLE,
  labId: CKA_MODULE_5_5_LAB_ID,
  labUrl: CKA_MODULE_5_5_LAB_URL,
  units: CKA_MODULE_5_5_UNITS,
};
