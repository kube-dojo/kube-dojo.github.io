/**
 * Daily Dojo pack for Kubernetes Basics Module 1.5 (Services - Stable Networking), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Kubernetes Basics 1.5 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.5-services/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_PROBLEM = {
  anchor: 'the-problem-services-solve',
  title: 'The Problem Services Solve',
};
const SECTION_CREATING = {
  anchor: 'creating-services',
  title: 'Creating Services',
};
const SECTION_TYPES = {
  anchor: 'service-types-trade-off-comparison',
  title: 'Service Types Trade-off Comparison',
};
const SECTION_DNS = {
  anchor: 'service-discovery-and-dns',
  title: 'Service Discovery and DNS',
};
const SECTION_MISTAKES = {
  anchor: 'common-mistakes',
  title: 'Common Mistakes',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const SERVICE = {
  title: 'Kubernetes documentation: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const SERVICE_API = {
  title: 'Kubernetes API reference: Service',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/core/service-v1/',
};
const DNS = {
  title: 'Kubernetes documentation: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes documentation: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const VIRTUAL_IPS = {
  title: 'Kubernetes documentation: Virtual IPs and Service Proxies',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/',
};
const NETWORK_POLICIES = {
  title: 'Kubernetes documentation: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};
const DEBUG_SERVICE = {
  title: 'Kubernetes documentation: Debug Services',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
};
const DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const PODS = { title: 'Kubernetes documentation: Pods', url: 'https://kubernetes.io/docs/concepts/workloads/pods/' };
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
};
const LABELS = {
  title: 'Kubernetes documentation: Labels and Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/',
};
const UDP_MAN = { title: 'Linux manual page: udp(7)', url: 'https://man7.org/linux/man-pages/man7/udp.7.html' };
const SOURCE_IP = {
  title: 'Kubernetes documentation: Using Source IP',
  url: 'https://kubernetes.io/docs/tutorials/services/source-ip/',
};
const KIND_LOADBALANCER = {
  title: 'kind documentation: LoadBalancer',
  url: 'https://kind.sigs.k8s.io/docs/user/loadbalancer/',
};
const KIND_CONFIGURATION = {
  title: 'kind documentation: Configuration',
  url: 'https://kind.sigs.k8s.io/docs/user/configuration/',
};
const KIND_KUBEADM_CONFIG = {
  title: 'kind v0.33.0 source: kubeadm configuration',
  url: 'https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/kubeadm/config.go',
};
const KUBEADM_DEFAULTS = {
  title: 'Kubernetes v1.37.0 source: kubeadm v1beta4 defaults',
  url: `${K8S_SOURCE}/cmd/kubeadm/app/apis/kubeadm/v1beta4/defaults.go`,
};
const CORE_TYPES = {
  title: 'Kubernetes v1.37.0 source: core/v1 API types',
  url: `${K8S_SOURCE}/staging/src/k8s.io/api/core/v1/types.go`,
};
const PRINTERS = {
  title: 'Kubernetes v1.37.0 source: table printers',
  url: `${K8S_SOURCE}/pkg/printers/internalversion/printers.go`,
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-5-r1-call-the-service',
    number: 1,
    title: 'Call the Service, Not the Pod',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      "A Deployment manages replaceable Pods, and a replacement Pod has its own network identity. A client that stores one Pod's IP address keeps calling the old address when that Pod is replaced, even though a new, ready Pod is running. A Service with a cluster IP gives clients a virtual IP and a DNS name while the Pods it selects can change. So configure the client with the Service DNS name. The same holds when the workload scales: the client still needs one Service address, normally obtained by resolving its name, while the set of backend Pods grows.",
    workedExample: {
      title: 'A rollout seen from the client',
      language: 'text',
      code:
        'Client stores a payment Pod IP   rollout replaces that Pod   client calls an old address\n' +
        'Client stores payments.finance   rollout replaces that Pod   name still leads to the Service',
      takeaway:
        "The replacement Pod has its own address, while the Service keeps its address, so the client that uses the Service name keeps the same destination.",
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r1-call-the-service-q1',
        prompt:
          "A checkout client stores a payment Pod's IP address and starts failing after the Deployment replaces that Pod. What do you change?",
        options: [
          {
            id: 'a',
            label: "Store the replacement Pod's new IP address instead.",
            correct: false,
            explanation:
              'Each replacement has its own network identity, so a later replacement leaves the client calling an old address again. A Service gives it an address that stays while Pods change.',
          },
          {
            id: 'b',
            label: "Add each current Pod's IP address to the client.",
            correct: false,
            explanation:
              'The client needs one Service address, not one per Pod. The backend set can change size while the Service address stays in place.',
          },
          {
            id: 'c',
            label: "Configure the client with the Service's DNS name.",
            correct: true,
            explanation:
              'A normal Service keeps its own address when the Deployment replaces a Pod, and the replacement can have a different Pod IP.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PROBLEM.anchor,
    parentSectionTitle: SECTION_PROBLEM.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT, PODS, POD_LIFECYCLE, SERVICE, DNS, ENDPOINT_SLICES],
  },
  {
    id: 'k8s-basics-1-5-r1-selector-and-ports',
    number: 2,
    title: 'Line Up the Selector and the Ports',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Two parts of a Service must line up with its Pods. Its selector must match Pod labels: every selector key and value must occur on the Pod, and extra Pod labels are allowed. Its ports map the client side to the backend: clients use port on the Service, and targetPort must reach a listener, either by number or by the name of a container port. If you leave targetPort out, it defaults to the Service port. Protocol defaults to TCP; the Service API also supports UDP and SCTP. Before applying the manifest, check the selector against the Pod labels and the target port against the workload\'s listener.',
    workedExample: {
      title: 'The lab Service',
      language: 'yaml',
      code:
        'apiVersion: v1\n' +
        'kind: Service\n' +
        'metadata:\n' +
        '  name: web\n' +
        'spec:\n' +
        '  type: ClusterIP\n' +
        '  selector:\n' +
        '    app: web\n' +
        '  ports:\n' +
        '  - port: 8080\n' +
        '    targetPort: http\n' +
        '    protocol: TCP',
      takeaway:
        'Clients call TCP port 8080 on the Service, and targetPort: http points at the container port named http in each selected Pod, which is port 80 in the lab.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r1-selector-and-ports-q1',
        prompt:
          'A backend listens on TCP port 3000, and its clients call port 80. Which values go in the Service port entry?',
        options: [
          {
            id: 'a',
            label: 'port: 3000 and targetPort: 80',
            correct: false,
            explanation:
              'This swaps the two. port is what clients use at the Service address, and targetPort directs that traffic to the listener.',
          },
          {
            id: 'b',
            label: 'port: 80 and targetPort: 3000',
            correct: true,
            explanation:
              'Clients use port 80 at the Service address, and targetPort 3000 directs that traffic to the backend listener, with TCP as the protocol.',
          },
          {
            id: 'c',
            label: 'port: 80 and no targetPort',
            correct: false,
            explanation:
              'An omitted targetPort defaults to the Service port, so traffic would go to port 80 on the backend instead of its listener on 3000.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-5-r1-selector-and-ports-q2',
        prompt:
          "A client sends UDP traffic and resolves its Service name. The backend listens only for UDP, and the Service's port has no protocol set. Where is the mismatch?",
        options: [
          {
            id: 'a',
            label: 'The DNS record points at the wrong Service.',
            correct: false,
            explanation:
              'The DNS record can be right while the transport setting is wrong. Here the lookup worked, and the Service port is the problem.',
          },
          {
            id: 'b',
            label: 'The client calls the port, not the targetPort.',
            correct: false,
            explanation:
              'Calling the Service port is correct: clients use port at the Service address, and targetPort points at the backend listener.',
          },
          {
            id: 'c',
            label: 'That Service port is TCP by default.',
            correct: true,
            explanation:
              'Without a protocol field the Service uses TCP. A backend listening only for UDP needs protocol: UDP and the correct target port.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CREATING.anchor,
    parentSectionTitle: SECTION_CREATING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SERVICE_API, LABELS, UDP_MAN, DNS],
  },
  {
    id: 'k8s-basics-1-5-r1-entry-point-not-policy',
    number: 3,
    title: 'A Service Type Sets the Entry Point',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Each Service type gives callers a different way in. ClusterIP, the default, is reached by its DNS name or cluster IP from inside the cluster; it adds no node-port or load-balancer entry point, and any caller already able to reach it can attempt a connection. NodePort exposes a port on the nodes as well as a cluster IP, so reachability depends on node addresses, routing and firewall rules. LoadBalancer relies on a load-balancer integration to provision an address, and it allocates node ports by default. The type decides where traffic can enter, not which callers are allowed. On a cluster with no integration, such as kind without one, nothing populates a LoadBalancer Service\'s ingress status, while its cluster-internal path still works.',
    workedExample: {
      title: 'Three types, three entry points',
      language: 'text',
      code:
        'ClusterIP      DNS name or cluster IP, from inside the cluster\n' +
        'NodePort       a reachable node address and the allocated port\n' +
        'LoadBalancer   an address or hostname from a load-balancer integration',
      takeaway:
        'Each row names where a caller enters; none of them, on its own, says which callers may connect once they can reach that entry point.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r1-entry-point-not-policy-q1',
        prompt:
          'A payment cache should be reachable by the checkout Pods only. Does making its Service a ClusterIP enforce that?',
        options: [
          {
            id: 'a',
            label: 'No. It limits the entry point, not the callers.',
            correct: true,
            explanation:
              'ClusterIP gives a cluster-internal entry point, and any caller already able to reach it can attempt a connection.',
          },
          {
            id: 'b',
            label: 'Yes. Its selector lets the checkout Pods in.',
            correct: false,
            explanation:
              'The selector matches the backend Pods that receive traffic. It does not choose which clients may connect to the Service.',
          },
          {
            id: 'c',
            label: 'Yes. Without a node port, outside callers fail.',
            correct: false,
            explanation:
              'ClusterIP adds no node-port entry point, but any caller already able to reach the cluster IP can still attempt a connection.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-5-r1-entry-point-not-policy-q2',
        prompt:
          'On a default kind cluster, a LoadBalancer Service never shows an external address. What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'No integration is there to provision one.',
            correct: true,
            explanation:
              'A separate integration provisions an external address. In this cluster there is none to populate the Service\'s ingress status, while the cluster-internal path keeps working.',
          },
          {
            id: 'b',
            label: 'The Service itself has stopped working.',
            correct: false,
            explanation:
              'The Service still works on its cluster-internal path. Only the external address is missing, because no integration provides it.',
          },
          {
            id: 'c',
            label: 'Kubernetes skipped the node ports it needs.',
            correct: false,
            explanation:
              'A LoadBalancer Service allocates node ports by default. The missing piece is the integration that provisions the external address.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_TYPES.anchor,
    parentSectionTitle: SECTION_TYPES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      SERVICE,
      VIRTUAL_IPS,
      NETWORK_POLICIES,
      SOURCE_IP,
      KIND_CONFIGURATION,
      SERVICE_API,
      KIND_LOADBALANCER,
      PRINTERS,
      ENDPOINT_SLICES,
      PROBES,
    ],
  },
  {
    id: 'k8s-basics-1-5-r1-name-across-namespaces',
    number: 4,
    title: 'Name the Namespace When You Cross It',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'For a normal Service, the cluster DNS name has the form service.namespace.svc.cluster-domain and resolves to its cluster IP. With the normal cluster search list, a Pod in the same namespace can use the bare name, and a Pod in another namespace uses service.namespace. When two namespaces have a Service with the same name, a bare name can select the one in the caller\'s own namespace. A client that does not rely on search suffixes uses the full name, for example payments.finance.svc.cluster.local in a cluster with the cluster.local domain.',
    workedExample: {
      title: 'Names for payments in finance',
      language: 'text',
      code:
        'Pod in finance                     payments\n' +
        'Pod in another namespace           payments.finance\n' +
        'Client without search suffixes     payments.finance.svc.cluster.local',
      takeaway:
        'A caller in the Service\'s namespace can use the bare name, a caller in another namespace adds the namespace, and a client without search suffixes uses the full name.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r1-name-across-namespaces-q1',
        prompt:
          'Both default and finance have a Service named payments on port 80. A client Pod in default needs the one in finance. Which URL should it request?',
        options: [
          {
            id: 'a',
            label: 'http://payments:80/health',
            correct: false,
            explanation:
              "A bare payments lookup can select the Service in the caller's own namespace, which here is the one in default.",
          },
          {
            id: 'b',
            label: 'http://finance.payments:80/health',
            correct: false,
            explanation:
              'The Service name comes first and the namespace second: service.namespace, as in payments.finance.',
          },
          {
            id: 'c',
            label: 'http://payments.finance:80/health',
            correct: true,
            explanation:
              'With the normal cluster search path, payments.finance names the Service in finance. The full form payments.finance.svc.cluster.local also works in a cluster with that domain.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DNS.anchor,
    parentSectionTitle: SECTION_DNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DNS, KIND_CONFIGURATION, KIND_KUBEADM_CONFIG, KUBEADM_DEFAULTS, DEBUG_SERVICE, SERVICE],
  },
  {
    id: 'k8s-basics-1-5-r1-backends-after-dns',
    number: 5,
    title: 'A Working Lookup Is Not a Working Backend',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A Service selector matches Pod labels, and Kubernetes records the matching backends and their readiness in EndpointSlices. Ordinary Service routing uses ready endpoints. A normal Service can keep resolving while all of its ready backends are gone, so a lookup checks the name, not the backends. When the DNS answer looks right but requests fail, work down the backend path. If the backend set is empty, compare the Service selector with the Pod labels. If matching Pods appear in the slices with readiness false, inspect their probe and container state. If there are ready backends, compare the slice port with the real listener and test the protocol from the caller\'s network context.',
    workedExample: {
      title: 'A lookup that succeeds with no backends',
      language: 'text',
      code:
        'Service selector    app=frontend, tier=web\n' +
        'Pod labels          app=frontend, env=prod\n' +
        'DNS lookup          returns the Service cluster IP\n' +
        'Selected Pods       none: the Pods lack tier=web',
      takeaway:
        'The lookup succeeds because the Service exists, but the selector requires both pairs, so the Pods without tier=web are not selected and no backend is ready.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r1-backends-after-dns-q1',
        prompt:
          'A client resolves the web Service to its cluster IP, but every request through it fails. What does the successful lookup establish?',
        options: [
          {
            id: 'a',
            label: 'At least one ready Pod is behind the Service.',
            correct: false,
            explanation:
              'DNS can resolve the cluster IP without any ready backends. The lookup checks the name, not the backend set.',
          },
          {
            id: 'b',
            label: 'The name works; the backends are untested.',
            correct: true,
            explanation:
              'A lookup checks the name. A normal Service can keep resolving while all of its ready backends are gone, so check the backends next.',
          },
          {
            id: 'c',
            label: "The Service's selector matches the Pods.",
            correct: false,
            explanation:
              'A Service with a selector that matches no Pod still resolves. Compare the selector with the Pod labels separately.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-5-r1-backends-after-dns-q2',
        prompt:
          "The web Service resolves, and its EndpointSlices list the matching Pods, all with readiness false. What do you inspect next?",
        options: [
          {
            id: 'a',
            label: "The Pods' probe results and container state",
            correct: true,
            explanation:
              'The selector already matches, since the Pods appear in the slices. With readiness false, inspect their probe and container state next.',
          },
          {
            id: 'b',
            label: "The Service's selector against the Pods' labels",
            correct: false,
            explanation:
              'That is the first check when the backend set is empty. Here the Pods appear in the slices, so the selector already matches them.',
          },
          {
            id: 'c',
            label: "The client's DNS name and its search domain",
            correct: false,
            explanation:
              'The name already resolves. The failure is further down the path, in the readiness of the selected Pods.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MISTAKES.anchor,
    parentSectionTitle: SECTION_MISTAKES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ENDPOINT_SLICES, SERVICE, PROBES, DNS, DEBUG_SERVICE, CORE_TYPES, POD_LIFECYCLE],
  },
];

export const KUBERNETES_BASICS_MODULE_1_5_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.5',
  title: 'Services',
  subtitle: 'Give clients a stable name, line up selectors and ports, and follow a failing Service past its DNS answer.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.5: Services - Stable Networking',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
