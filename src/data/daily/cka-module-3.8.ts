/**
 * Daily Dojo pack: eight units derived from CKA Module 3.8 (Cluster Networking Data Path),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_3_8_PARENT_PATH = '/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/';
export const CKA_MODULE_3_8_PARENT_TITLE = 'Module 3.8: Cluster Networking Data Path';
export const CKA_MODULE_3_8_LAB_ID = 'cka-3.8-cluster-networking';
export const CKA_MODULE_3_8_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.8-cluster-networking';

const VIRTUAL_IPS = {
  title: 'Kubernetes Docs: Virtual IPs and Service Proxies',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/',
};
const VIRTUAL_IPS_NFTABLES = {
  title: 'Kubernetes Docs: nftables proxy mode',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables',
};
const EXTERNAL_TRAFFIC_POLICY = {
  title: 'Kubernetes Docs: External traffic policy',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy',
};
const TERMINATING_ENDPOINTS = {
  title: 'Kubernetes Docs: Traffic to terminating endpoints',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/#traffic-to-terminating-endpoints',
};
const SOURCE_IP = {
  title: 'Kubernetes Docs: Using Source IP',
  url: 'https://kubernetes.io/docs/tutorials/services/source-ip/',
};
const SERVICES_NETWORKING = {
  title: 'Kubernetes Docs: Services, Load Balancing, and Networking',
  url: 'https://kubernetes.io/docs/concepts/services-networking/',
};
const NETWORK_PLUGINS = {
  title: 'Kubernetes Docs: Network Plugins',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const DEBUG_SERVICE = {
  title: 'Kubernetes Docs: Debug Services',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
};
const CLUSTER_NETWORKING = {
  title: 'Kubernetes Docs: Cluster Networking',
  url: 'https://kubernetes.io/docs/concepts/cluster-administration/networking/',
};
const DNS_FOR_SERVICES = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const DNS_DEBUGGING = {
  title: 'Kubernetes Docs: Debugging DNS Resolution',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/',
};
const KUBECTL_DEBUG = {
  title: 'kubectl reference: kubectl debug',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/',
};
const KIND_KUBE_PROXY_MODE = {
  title: 'kind Docs: kube-proxy mode',
  url: 'https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode',
};

export const CKA_MODULE_3_8_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-3-8-packet-walk',
    number: 1,
    title: 'Follow One Packet to a ClusterIP',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A client pod that calls a ClusterIP Service believes it is talking to the Service address, but the backend pod receives a packet addressed to its own pod IP. The packet leaves the client through a veth pair into the node network namespace. There, rules that kube-proxy programmed match the Service IP and port, choose one endpoint and rewrite the destination: destination NAT, or DNAT. Conntrack records the mapping. The node then does an ordinary route lookup: a local backend is reached through another veth, a remote one through the path the CNI plugin built, which may be a tunnel, a native route or an eBPF program. The backend replies to the client pod IP it saw, and conntrack recognises the reply as part of the NATed flow and rewrites its source back to the Service address, so the client socket is never surprised. No userspace process carries the data packets on this path.',
    workedExample: {
      title: 'The same connection seen at three points',
      language: 'text',
      code: [
        'client socket:      10.244.1.5:43210 -> 10.96.0.50:80   (Service IP)',
        'after node DNAT:    10.244.1.5:43210 -> 10.244.2.8:80   (backend pod IP)',
        'reply after conntrack reverses it:',
        '                    10.96.0.50:80    -> 10.244.1.5:43210',
      ].join('\n'),
      takeaway:
        'Name every hop when you debug: veth, Service rules, conntrack, route lookup, CNI delivery. Each one leaves different evidence.',
    },
    checks: [
      {
        id: 'cka-3-8-packet-walk-q1',
        prompt: 'Which component remembers the NAT mapping so that the reply reaches the client as if it came from the Service IP?',
        options: [
          {
            id: 'a',
            label: 'kube-proxy, which receives the reply and rewrites it in userspace.',
            correct: false,
            explanation: 'kube-proxy programs rules; on Linux it does not sit in the data path of each packet.',
          },
          {
            id: 'b',
            label: 'The kernel connection-tracking table, conntrack.',
            correct: true,
            explanation: 'Correct. Conntrack stores the flow and reverses the translation for the reply direction.',
          },
          {
            id: 'c',
            label: 'CoreDNS, which maps the backend pod IP back to the Service name.',
            correct: false,
            explanation: 'CoreDNS answers name lookups before the connection starts; it never sees the data packets.',
          },
        ],
      },
    ],
    parentAnchor: 'part-1-build-the-packet-walk-mental-model',
    parentSectionTitle: 'Part 1: Build the Packet-Walk Mental Model',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [VIRTUAL_IPS, SERVICES_NETWORKING],
  },
  {
    id: 'cka-3-8-kube-proxy-modes',
    number: 2,
    title: 'Read the kube-proxy Mode Before You Read Rules',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kube-proxy watches Services and EndpointSlices and programs each node; its mode decides where that programming lives. On Kubernetes 1.37, iptables is still the Linux default when no mode is set, and kube-proxy now warns and records a KubeProxyDefaultMode event on the Node when it starts without an explicit mode, because the default is planned to move to nftables in 1.40. kubeadm 1.37 writes mode: iptables when you choose nothing, and kind defaults to iptables too. nftables mode has been GA since 1.33 and keeps every rule in one table named kube-proxy, with chains named after namespace/service. ipvs mode has been deprecated since 1.35 and is planned to be disabled by default in 1.40 and removed in 1.43. Read the mode from object state, the kube-proxy ConfigMap on kubeadm and kind clusters, rather than from a log line, then use the matching tool. An empty iptables view on an nftables node is not missing programming.',
    workedExample: {
      title: 'Mode first, then the matching tool',
      language: 'bash',
      code: [
        "kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\\.conf}' | grep -E '^mode:'",
        '# mode: iptables',
        "iptables-save -t nat | grep -F 'shop/inventory'        # iptables mode",
        "nft list table ip kube-proxy | grep -F 'shop/inventory' # nftables mode",
        'ipvsadm -Ln -t 10.96.88.20:8080                      # deprecated ipvs mode',
      ].join('\n'),
      takeaway: 'Search rules for <namespace>/<service>: kube-proxy writes that name into iptables comments and nftables chain names.',
    },
    checks: [
      {
        id: 'cka-3-8-kube-proxy-modes-q1',
        prompt:
          'Service traffic from pods on a node works, but iptables-save on that node shows nothing for the Service. What do you check first?',
        options: [
          {
            id: 'a',
            label: 'The kube-proxy mode, because an nftables-mode node keeps its Service rules in the kube-proxy nftables table.',
            correct: true,
            explanation: 'Correct. Working traffic plus an empty iptables view usually means you are reading the wrong tool.',
          },
          {
            id: 'b',
            label: 'Restart kube-proxy, because its rules are clearly missing.',
            correct: false,
            explanation: 'Traffic works, so the node is programmed; restarting destroys evidence without a reason.',
          },
          {
            id: 'c',
            label: 'The CoreDNS logs, because DNS must have returned the wrong address.',
            correct: false,
            explanation: 'Traffic to the Service works, so DNS is not the question; the question is where the rules live.',
          },
        ],
      },
    ],
    parentAnchor: '11-what-kube-proxy-actually-does',
    parentSectionTitle: '1.1 What kube-proxy Actually Does',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [VIRTUAL_IPS, VIRTUAL_IPS_NFTABLES, KIND_KUBE_PROXY_MODE],
  },
  {
    id: 'cka-3-8-traffic-policy',
    number: 3,
    title: 'Traffic Policies Decide Source IP and Which Endpoints Count',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'externalTrafficPolicy applies to NodePort and LoadBalancer traffic. The default, Cluster, lets any node forward to any ready endpoint and source-NATs the traffic, so the backend sees a node address. Local sends traffic only to endpoints on the node that received it, which preserves the client IP; a node with no local endpoint drops the traffic instead of forwarding it. For LoadBalancer Services, kube-proxy answers a health check on healthCheckNodePort successfully only on nodes with a local endpoint, so a load balancer that uses it avoids empty nodes. internalTrafficPolicy does the same for pod-to-ClusterIP traffic: Local keeps it on the client node and drops it there if no local endpoint exists. When a policy leaves kube-proxy with no ready endpoint at all, it falls back to endpoints that are still serving while they terminate, which keeps a rolling update from dropping traffic.',
    workedExample: {
      title: 'Preserve the client IP for an ingress controller',
      language: 'yaml',
      code: [
        'apiVersion: v1',
        'kind: Service',
        'metadata:',
        '  name: ingress',
        'spec:',
        '  type: LoadBalancer',
        '  externalTrafficPolicy: Local   # client IP kept; empty nodes drop traffic',
        '  selector:',
        '    app: ingress',
        '  ports:',
        '  - port: 443',
      ].join('\n'),
      takeaway: 'Choose Local only when endpoint placement and load-balancer health checks keep traffic away from empty nodes.',
    },
    checks: [
      {
        id: 'cka-3-8-traffic-policy-q1',
        prompt:
          'A NodePort Service uses the default externalTrafficPolicy. The backend logs show node addresses instead of client addresses. What is the explanation?',
        options: [
          {
            id: 'a',
            label: 'A routing failure: the CNI is rewriting source addresses by mistake.',
            correct: false,
            explanation: 'Nothing is broken; the default Cluster policy source-NATs external traffic by design.',
          },
          {
            id: 'b',
            label: 'Expected behaviour: Cluster source-NATs the traffic so any node can forward it and get the reply back.',
            correct: true,
            explanation: 'Correct. Use Local, with endpoint-aware load balancing, when the pod must see the client IP.',
          },
          {
            id: 'c',
            label: 'The Service needs internalTrafficPolicy: Local to show client addresses.',
            correct: false,
            explanation: 'internalTrafficPolicy governs traffic from pods inside the cluster, not NodePort traffic from outside.',
          },
        ],
      },
    ],
    parentAnchor: '12-nodeport-adds-source-nat-decisions',
    parentSectionTitle: '1.2 NodePort Adds Source-NAT Decisions',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [EXTERNAL_TRAFFIC_POLICY, TERMINATING_ENDPOINTS, SOURCE_IP],
  },
  {
    id: 'cka-3-8-endpointslices-then-node-rules',
    number: 4,
    title: 'EndpointSlices First, Node Rules Second',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Service is only as good as its ready endpoints. Read them from EndpointSlices, the API kube-proxy and cluster DNS read, with the label kubernetes.io/service-name=<service>. Each endpoint carries ready, serving and terminating conditions, so a Running pod whose readiness probe fails shows up as ready: false and receives no new connections. The v1 Endpoints API has been deprecated since 1.33; kubectl get endpoints still answers after a warning, but it hides terminating state and is not what the data path uses. If the EndpointSlices hold no ready endpoint, stay at the API level: selector, namespace, labels and readiness. Only when endpoints are correct do node rules become interesting. In iptables mode each ready endpoint becomes one KUBE-SEP chain with one DNAT rule, so comparing the DNAT targets with the EndpointSlice addresses tells you whether this node received and programmed the Service state.',
    workedExample: {
      title: 'API view, then the node view',
      language: 'bash',
      code: [
        'kubectl get endpointslice -l kubernetes.io/service-name=trace-svc',
        "# trace-svc-x7k2p   IPv4   80   10.244.0.5,10.244.0.6",
        "iptables-save -t nat | grep -F 'trace-lab/trace-svc' | grep -o -- '--to-destination [0-9.:]*'",
        '# --to-destination 10.244.0.5:80',
        '# --to-destination 10.244.0.6:80',
      ].join('\n'),
      takeaway: 'One ready endpoint, one DNAT target: when the two lists differ, the node is out of step with the API.',
    },
    checks: [
      {
        id: 'cka-3-8-endpointslices-then-node-rules-q1',
        prompt:
          'DNS returns the ClusterIP, but the Service EndpointSlice lists its two pods with ready: false. The pods are Running. Where do you look next?',
        options: [
          {
            id: 'a',
            label: 'The readiness probes, pod events and the application port.',
            correct: true,
            explanation: 'Correct. The Service has no ready backend; that is an API-level problem, not a packet-forwarding one.',
          },
          {
            id: 'b',
            label: 'The node iptables rules, because kube-proxy failed to program the endpoints.',
            correct: false,
            explanation: 'kube-proxy correctly skips not-ready endpoints; debugging node rules here wastes time.',
          },
          {
            id: 'c',
            label: 'kubectl get endpoints, because it is the source of truth for Service backends.',
            correct: false,
            explanation: 'The Endpoints API is deprecated and is not what kube-proxy reads; EndpointSlices are the source of truth.',
          },
        ],
      },
    ],
    parentAnchor: '22-service-traffic-is-the-kube-proxy-promise',
    parentSectionTitle: '2.2 Service Traffic Is the kube-proxy Promise',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [ENDPOINT_SLICES, DEBUG_SERVICE],
  },
  {
    id: 'cka-3-8-overlay-mtu',
    number: 5,
    title: 'Overlays Cost Bytes: Reason About MTU',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An overlay wraps each pod packet in an outer packet between node IPs, so the underlay never needs to know pod CIDRs. The wrapper has a fixed size: IP-in-IP adds a 20-byte outer IPv4 header, and IPv4 VXLAN adds 50 bytes. On a 1500-byte underlay, the pod interface may use at most 1480 bytes with IP-in-IP or 1450 with VXLAN. If the pod MTU stays at 1500, small requests still fit and pass, while full-size packets no longer fit once wrapped and can vanish, which looks like a timeout on large responses only. Native routing avoids the wrapper but needs the network, cloud routes or BGP to know every pod CIDR, so its failures look like ordinary missing routes and break even tiny packets. A CNI product name is not an explanation: most plugins support several modes, so inspect the configured mode, the tunnel interfaces and the routes before choosing a theory.',
    workedExample: {
      title: 'Compare MTU on both sides of the tunnel',
      language: 'bash',
      code: [
        'kubectl exec <pod> -- ip link show eth0',
        '#   ... mtu 1500   <- too large for IPv4 VXLAN on a 1500-byte underlay',
        'ip -d link show | grep -E "mtu|vxlan|geneve|ipip"',
        '#   vxlan device ... mtu 1450',
      ].join('\n'),
      takeaway: 'Size-dependent cross-node failures point to MTU; size-independent ones point to routes, firewalls or a blocked tunnel.',
    },
    checks: [
      {
        id: 'cka-3-8-overlay-mtu-q1',
        prompt:
          'After a move to an overlay mode, same-node calls and small cross-node calls work, but large cross-node responses time out. What is the most likely cause?',
        options: [
          {
            id: 'a',
            label: 'A missing route to the remote pod CIDR.',
            correct: false,
            explanation: 'A missing route would break small cross-node packets too, and they work.',
          },
          {
            id: 'b',
            label: 'Pod MTU not reduced for the encapsulation overhead.',
            correct: true,
            explanation: 'Correct. Only packets that no longer fit after wrapping fail, which is why the symptom depends on size.',
          },
          {
            id: 'c',
            label: 'kube-proxy selecting a terminating endpoint.',
            correct: false,
            explanation: 'Endpoint choice does not depend on payload size, and same-node calls through the same Service work.',
          },
        ],
      },
    ],
    parentAnchor: '23-overlay-and-native-routing-change-the-failure-modes',
    parentSectionTitle: '2.3 Overlay and Native Routing Change the Failure Modes',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [CLUSTER_NETWORKING, NETWORK_PLUGINS],
  },
  {
    id: 'cka-3-8-dns-is-service-traffic',
    number: 6,
    title: 'DNS Rides the Service Path',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A pod with the default ClusterFirst DNS policy gets a resolv.conf whose nameserver is the kube-dns Service ClusterIP in kube-system, a search list that starts with <namespace>.svc.cluster.local svc.cluster.local cluster.local, and options ndots:5. A DNS query is therefore Service traffic: kube-proxy translates it to one of the CoreDNS pods labelled k8s-app=kube-dns. Broken Service translation can look like a DNS outage while CoreDNS is healthy, and a default-deny egress policy that forgets UDP and TCP port 53 to the CoreDNS pods breaks every name. Keep two questions apart: did the name resolve, and did the connection to the resolved address work? A correct ClusterIP from nslookup moves the problem to endpoints, translation, policy or the application. Names with fewer than five dots go through the search list first, so a trailing dot or a lower ndots saves queries for workloads that mostly call external names.',
    workedExample: {
      title: 'Resolution first, transport second',
      language: 'bash',
      code: [
        'kubectl exec client -- cat /etc/resolv.conf',
        '# nameserver 10.96.0.10',
        '# search shop.svc.cluster.local svc.cluster.local cluster.local',
        '# options ndots:5',
        'kubectl exec client -- nslookup inventory.shop.svc.cluster.local',
        'kubectl exec client -- wget -qO- --timeout=5 http://inventory.shop:8080',
      ].join('\n'),
      takeaway: 'Write DNS egress allow rules against the CoreDNS pods, not the ClusterIP, and test names and connections separately.',
    },
    checks: [
      {
        id: 'cka-3-8-dns-is-service-traffic-q1',
        prompt:
          'nslookup for a Service name times out from one pod, while CoreDNS pods are Running and Ready. Which explanation fits the data path?',
        options: [
          {
            id: 'a',
            label: 'CoreDNS must be crashing silently, so restart it.',
            correct: false,
            explanation: 'Restarting first destroys evidence; healthy pods point at the path to them, not at the pods.',
          },
          {
            id: 'b',
            label: 'The query to the kube-dns ClusterIP is not reaching CoreDNS, for example through an egress policy or broken Service translation.',
            correct: true,
            explanation: 'Correct. DNS is a Service flow, so policy and kube-proxy sit between the client and healthy CoreDNS pods.',
          },
          {
            id: 'c',
            label: 'The search list is missing, so short names cannot resolve.',
            correct: false,
            explanation: 'A missing search list would return NXDOMAIN quickly for short names, not a timeout for every name.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-dns-is-a-service-client-too',
    parentSectionTitle: 'Part 3: DNS Is a Service Client Too',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [DNS_FOR_SERVICES, DNS_DEBUGGING],
  },
  {
    id: 'cka-3-8-minimum-sequence',
    number: 7,
    title: 'One Fact Per Layer: The Minimum Sequence',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'When a client cannot reach a Service by name, collect one fact per layer and stop as soon as a layer fails. First, does the name resolve from the client to the expected ClusterIP? Second, does the Service EndpointSlice list ready endpoints? Third, can the client reach one endpoint directly by pod IP and port? The comparison between the Service call and the direct call isolates one layer: if the direct call works and the Service call fails, suspect Service translation, the Service port and targetPort, or conntrack; if the direct call fails too, suspect NetworkPolicy, the CNI path, routes, MTU or the application listener. Only then read node state with the tool for the node proxy mode. A NetworkPolicy that blocks a backend leaves DNS and the EndpointSlice unchanged and turns both calls into timeouts, which is the signature of a dropped packet rather than of a missing endpoint.',
    workedExample: {
      title: 'Three commands, three layers',
      language: 'bash',
      code: [
        'kubectl exec client -- nslookup inventory.shop.svc.cluster.local     # layer 1: name',
        'kubectl get endpointslice -n shop -l kubernetes.io/service-name=inventory  # layer 2: selection',
        'kubectl exec client -- wget -qO- --timeout=5 http://10.244.3.22:8080  # layer 3: direct reach',
      ].join('\n'),
      takeaway: 'Record each answer before going deeper; skipped observations are how teams debug CoreDNS for a selector problem.',
    },
    checks: [
      {
        id: 'cka-3-8-minimum-sequence-q1',
        prompt:
          'DNS resolves, the EndpointSlice lists two ready endpoints, the direct pod-IP call succeeds, and the Service call fails. What is most suspicious?',
        options: [
          {
            id: 'a',
            label: 'The CNI tunnel between nodes.',
            correct: false,
            explanation: 'The direct pod-IP call proves the pod network carries the flow.',
          },
          {
            id: 'b',
            label: 'Service translation: the Service port and targetPort, the node rules, or stale conntrack state.',
            correct: true,
            explanation: 'Correct. The only layer the two calls do not share is the virtual IP translation.',
          },
          {
            id: 'c',
            label: 'A NetworkPolicy denying ingress to the backend.',
            correct: false,
            explanation: 'Such a policy would block the direct pod-IP call as well, and that call succeeded.',
          },
        ],
      },
    ],
    parentAnchor: '41-the-minimum-useful-command-sequence',
    parentSectionTitle: '4.1 The Minimum Useful Command Sequence',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [DEBUG_SERVICE, ENDPOINT_SLICES],
  },
  {
    id: 'cka-3-8-conntrack-and-capture',
    number: 8,
    title: 'Prove the NAT: Conntrack Entries and Captures',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Two tools turn the packet walk into evidence. A conntrack entry shows both halves of a NATed flow: the original direction keeps the address the client used, dst=<ClusterIP>, and the reply direction names the pod that really answered, src=<pod IP>. That pair is the clearest single proof that DNAT happened. Existing TCP flows keep their mapping until they close or time out, which is why old connections can hang after a rollout while new ones work; delete only targeted entries, never the whole table. A packet capture in the node network namespace with -i any shows the same connection twice: on the client veth, addressed to the ClusterIP, and on a backend veth, addressed to the pod IP after DNAT. tcpdump needs the NET_RAW capability; kubectl debug with --profile=netadmin adds NET_ADMIN and NET_RAW, and against node/<name> it runs in the node host namespaces.',
    workedExample: {
      title: 'One flow in conntrack',
      language: 'text',
      code: [
        '$ conntrack -L -p tcp -d 10.96.12.34',
        'tcp 6 117 TIME_WAIT src=10.244.0.7 dst=10.96.12.34 sport=51022 dport=80 \\',
        '    src=10.244.0.5 dst=10.244.0.7 sport=80 dport=51022 [ASSURED] mark=0 use=1',
      ].join('\n'),
      takeaway: 'Original half: what the client asked for. Reply half: who actually answered.',
    },
    checks: [
      {
        id: 'cka-3-8-conntrack-and-capture-q1',
        prompt: 'In a conntrack entry for a Service flow, which field proves which backend pod served the connection?',
        options: [
          {
            id: 'a',
            label: 'The dst address of the original direction.',
            correct: false,
            explanation: 'The original direction keeps the ClusterIP the client connected to, before translation.',
          },
          {
            id: 'b',
            label: 'The src address of the reply direction.',
            correct: true,
            explanation: 'Correct. The reply comes from the endpoint the node chose, so its address is the backend pod IP.',
          },
          {
            id: 'c',
            label: 'The use counter at the end of the line.',
            correct: false,
            explanation: 'use is a reference count inside the kernel and says nothing about the chosen backend.',
          },
        ],
      },
    ],
    parentAnchor: '43-conntrack-is-hidden-state-not-magic',
    parentSectionTitle: '4.3 Conntrack Is Hidden State, Not Magic',
    labId: CKA_MODULE_3_8_LAB_ID,
    labUrl: CKA_MODULE_3_8_LAB_URL,
    sources: [VIRTUAL_IPS, KUBECTL_DEBUG],
  },
];

export const CKA_MODULE_3_8_PACK: DailyPack = {
  id: 'cka-module-3.8',
  title: 'CKA Cluster Networking Data Path',
  subtitle:
    'Eight 3–5 minute units from CKA Module 3.8 — the packet walk, kube-proxy modes, traffic policies, EndpointSlices and node rules, overlay MTU, DNS as Service traffic, the minimum diagnostic sequence, and proving NAT with conntrack and captures.',
  parentModulePath: CKA_MODULE_3_8_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_3_8_PARENT_TITLE,
  labId: CKA_MODULE_3_8_LAB_ID,
  labUrl: CKA_MODULE_3_8_LAB_URL,
  units: CKA_MODULE_3_8_UNITS,
};
