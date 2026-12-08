/**
 * Daily Dojo pack for Kubernetes Basics Module 1.5 (Services - Stable Networking), rebuilt for the
 * accepted moonshot lesson and written to docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per
 * practised idea, in lesson order. Every idea, example, correct option and explanation rests on
 * SUPPORTED claims of the accepted Kubernetes Basics 1.5 claim set; the unit-to-claim map travels with
 * the pack review, not in this file. Unit ids are new: the withdrawn pack's unit ids are never reused.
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
const SECTION_DIAGNOSE = {
  anchor: 'diagnose-a-service-from-first-principles',
  title: 'Diagnose a Service from First Principles',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const SERVICE = {
  title: 'Kubernetes documentation: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const DNS_POD_SERVICE = {
  title: 'Kubernetes documentation: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes documentation: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const DEBUG_SERVICE = {
  title: 'Kubernetes documentation: Debug Services',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
};
const VIRTUAL_IPS = {
  title: 'Kubernetes documentation: Virtual IPs and Service Proxies',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/',
};
const SERVICE_API = {
  title: 'Kubernetes API reference: Service',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/core/service-v1/',
};
const NETWORK_POLICIES = {
  title: 'Kubernetes documentation: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};
const SOURCE_IP = {
  title: 'Kubernetes tutorial: Using Source IP',
  url: 'https://kubernetes.io/docs/tutorials/services/source-ip/',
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
const LABELS = {
  title: 'Kubernetes documentation: Labels and Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/',
};
const OBJECT_MANAGEMENT = {
  title: 'Kubernetes documentation: Kubernetes Object Management',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/object-management/',
};
const KUBECTL_EXPOSE = {
  title: 'kubectl reference: kubectl expose',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/',
};
const KUBECTL_GET = {
  title: 'kubectl reference: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
};
const CONFIGURE_PROBES = {
  title: 'Kubernetes documentation: Configure Liveness, Readiness and Startup Probes',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/',
};
const UDP_MAN = { title: 'Linux manual page: udp(7)', url: 'https://man7.org/linux/man-pages/man7/udp.7.html' };
const KIND_CONFIGURATION = {
  title: 'kind documentation: Configuration',
  url: 'https://kind.sigs.k8s.io/docs/user/configuration/',
};
const KIND_LOADBALANCER = {
  title: 'kind documentation: LoadBalancer',
  url: 'https://kind.sigs.k8s.io/docs/user/loadbalancer/',
};
const PRINTERS = {
  title: 'Kubernetes v1.37.0 source: kubectl table printers',
  url: `${K8S_SOURCE}/pkg/printers/internalversion/printers.go`,
};
const DESCRIBE = {
  title: 'Kubernetes v1.37.0 source: kubectl describe',
  url: `${K8S_SOURCE}/staging/src/k8s.io/kubectl/pkg/describe/describe.go`,
};
const PROBER = {
  title: 'Kubernetes v1.37.0 source: kubelet prober',
  url: `${K8S_SOURCE}/pkg/kubelet/prober/prober.go`,
};
const CORE_TYPES = {
  title: 'Kubernetes v1.37.0 source: core/v1 API types',
  url: `${K8S_SOURCE}/staging/src/k8s.io/api/core/v1/types.go`,
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-5-r2-name-not-pod-ip',
    number: 1,
    title: 'Call the Name, Not the Pod',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      "Your checkout app calls payments at the IP address of one payment Pod, and a rollout is coming. A Deployment manages replaceable Pods, and a replacement has its own network identity, so after a replacement checkout can still be calling the old address. A container restart within the same Pod leaves the Pod's identity in place. A Service with a cluster IP gives clients a virtual IP and a DNS name while its selected Pods change, and a normal Service keeps its own address when the Deployment replaces a Pod.",
    workedExample: {
      title: 'One destination through a rollout',
      language: 'text',
      code:
        'Pod IP in the client     checkout -> one payment Pod\n' +
        'Rollout                  the Deployment replaces that Pod; the new Pod has its own identity\n' +
        'Service name instead     checkout -> payments.finance -> Service cluster IP -> a ready payment Pod',
      takeaway:
        'The stored Pod address belonged to one replaceable Pod, while a normal Service keeps its name and its own address when the Deployment replaces a payment Pod.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r2-name-not-pod-ip-q1',
        prompt:
          'Your checkout client is configured with the IP address of one payment Pod. During a rollout the Deployment replaces that Pod, and checkout requests start to break. What should checkout be configured with instead?',
        options: [
          {
            id: 'a',
            label: "The replacement Pod's IP address",
            correct: false,
            explanation:
              'A Pod address follows one replaceable Pod. Each replacement has its own network identity and can have a different Pod IP, so a stored replacement address can break again when that Pod is replaced.',
          },
          {
            id: 'b',
            label: 'The IP addresses of the payment Pods',
            correct: false,
            explanation:
              'Each of those Pods is replaceable too, and each replacement has its own network identity, so each stored address can break at a rollout. A normal Service keeps its own address when the Deployment replaces a Pod.',
          },
          {
            id: 'c',
            label: 'The Service DNS name for payments',
            correct: true,
            explanation:
              'A Service with a cluster IP gives clients a DNS name and a virtual IP while its selected Pods change, and a normal Service keeps its own address when the Deployment replaces a Pod.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PROBLEM.anchor,
    parentSectionTitle: SECTION_PROBLEM.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENT, SERVICE, DNS_POD_SERVICE, PODS, POD_LIFECYCLE, VIRTUAL_IPS],
  },
  {
    id: 'k8s-basics-1-5-r2-every-pair-must-match',
    number: 2,
    title: 'Every Label Pair Must Match',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your stable and preview web Pods both carry app: web, only the stable Pods also carry track: stable, and preview traffic must stay separate. A Service selects Pods by label, and the Deployment\'s Pod template is where the workload assigns those labels to new Pods. Every selector key and value must occur on a Pod, and extra Pod labels are allowed. So a selector with only app: web also selects the preview Pods, because they carry that pair too. A Service that selects both app: web and track: stable leaves the preview Pods out, because each required pair must match.',
    workedExample: {
      title: 'Two pairs, two sets of Pods',
      language: 'text',
      code:
        'Service selector     app: web   track: stable\n' +
        'Stable Pod labels    app: web   track: stable   -> both pairs occur: selected\n' +
        'Preview Pod labels   app: web                   -> track: stable missing: not selected',
      takeaway:
        'The preview Pods carry one of the two required pairs, so this selector leaves them out while it selects the stable Pods.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r2-every-pair-must-match-q1',
        prompt:
          'Your Service selector lists one pair, app: web. The stable Pods carry two labels, app: web and track: stable, and the preview Pods carry one label, app: web. Which Pods does the Service select?',
        options: [
          {
            id: 'a',
            label: 'Both sets, since each carries app: web',
            correct: true,
            explanation:
              'Every selector key and value must occur on a Pod, and extra Pod labels are allowed. Both sets carry app: web, so a selector with only that pair selects the preview Pods as well.',
          },
          {
            id: 'b',
            label: 'The stable Pods, since they also carry track: stable',
            correct: false,
            explanation:
              'Extra Pod labels are allowed, and this selector does not require track: stable. A selector with only the first pair, app: web, also selects the preview Pods.',
          },
          {
            id: 'c',
            label: 'The preview Pods, since their labels are just app: web',
            correct: false,
            explanation:
              'A Pod does not need labels equal to the selector: extra Pod labels are allowed, so the stable Pods match as well.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CREATING.anchor,
    parentSectionTitle: SECTION_CREATING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SERVICE, DEPLOYMENT, KUBECTL_EXPOSE, OBJECT_MANAGEMENT, LABELS, SERVICE_API, UDP_MAN],
  },
  {
    id: 'k8s-basics-1-5-r2-client-port-backend-port',
    number: 3,
    title: 'Client Port, Backend Port',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your clients need a fixed port on the Service, while the application in each Pod listens on its own port, and the two numbers do not have to match. In a Service port entry, port is the number clients use at the Service address, and targetPort directs that traffic to the backend. The backend needs a listener on the targetPort number, or a container port with that name and a listener on that port. If targetPort is omitted, it defaults to the Service port. TCP is the default protocol, so a backend listening only for UDP needs a Service port with protocol UDP.',
    workedExample: {
      title: 'The lab Service port',
      language: 'yaml',
      code: 'ports:\n- port: 8080\n  targetPort: http\n  protocol: TCP',
      takeaway:
        'Clients call TCP port 8080 on the Service. The value http refers to the port named http in a selected Pod, and in the lab that name resolves to port 80.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r2-client-port-backend-port-q1',
        prompt:
          'Your backend listens on TCP port 3000, and its clients call port 80 at the Service address. Which Service port entry sends their traffic to that listener?',
        options: [
          {
            id: 'a',
            label: 'Port 80 and targetPort 3000',
            correct: true,
            explanation:
              'Port 80 is the number clients use at the Service address, and targetPort 3000 directs that traffic to the listener.',
          },
          {
            id: 'b',
            label: 'Port 3000 and targetPort 80',
            correct: false,
            explanation:
              'This swaps the roles: clients would have to call 3000 at the Service, and the traffic would go to backend port 80 instead of the listener on 3000.',
          },
          {
            id: 'c',
            label: 'Port 80 and targetPort omitted',
            correct: false,
            explanation:
              'An omitted targetPort defaults to the Service port, so the traffic would go to backend port 80 instead of the listener on 3000.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CREATING.anchor,
    parentSectionTitle: SECTION_CREATING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SERVICE_API, LABELS, UDP_MAN, DNS_POD_SERVICE, SERVICE, ENDPOINT_SLICES, DEBUG_SERVICE],
  },
  {
    id: 'k8s-basics-1-5-r2-entry-point-for-the-caller',
    number: 4,
    title: 'The Entry Point the Caller Needs',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are choosing how callers will reach a workload, and each Service type gives them a different entry point. ClusterIP is the default type: callers inside the cluster use the Service DNS name or the cluster IP, and it adds no node-port or provider load-balancer entry point. NodePort exposes a port on nodes as well as a cluster IP. A LoadBalancer Service gets its address or hostname from a load-balancer integration, and a kind cluster needs such an integration to provision that path. A LoadBalancer whose external address shows as pending is waiting for an integration to provision an address. When the callers run inside the cluster and no outside caller needs the workload, ClusterIP is the type to choose; an outside caller would be a new requirement.',
    workedExample: {
      title: 'Three entry points',
      language: 'text',
      code:
        'ClusterIP      Service DNS name or cluster IP, from inside the cluster\n' +
        'NodePort       a reachable node address and the allocated port, plus a cluster IP\n' +
        'LoadBalancer   an address or hostname from a load-balancer integration',
      takeaway:
        'Each type adds a different way in. A caller inside the cluster already has the Service DNS name and cluster IP that ClusterIP provides.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r2-entry-point-for-the-caller-q1',
        prompt:
          'Your checkout Pods call payments, and both run in the same cluster. No client outside the cluster needs payments. Which Service type fits payments?',
        options: [
          {
            id: 'a',
            label: 'NodePort, reached at a node address',
            correct: false,
            explanation:
              'NodePort exposes a port on nodes as well as a cluster IP. Checkout runs inside the cluster and no outside client needs payments, so a cluster-internal entry point is enough and ClusterIP is the type to choose.',
          },
          {
            id: 'b',
            label: 'ClusterIP, reached by its DNS name',
            correct: true,
            explanation:
              'ClusterIP is the default type: callers inside the cluster use the Service DNS name or cluster IP, and it adds no node-port or provider load-balancer entry point.',
          },
          {
            id: 'c',
            label: 'LoadBalancer, reached at a provider address',
            correct: false,
            explanation:
              'A LoadBalancer address comes from a load-balancer integration, and without one to provision it the address can show as pending. With no outside caller, a cluster-internal entry point is enough and ClusterIP is the type to choose.',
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
    ],
  },
  {
    id: 'k8s-basics-1-5-r2-short-name-own-namespace',
    number: 5,
    title: 'Short Names and Namespaces',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      "Your client runs in one namespace and calls a Service that lives in another. A short lookup such as payments can select a Service in the caller's own namespace. Used from another namespace, a bare Service name either fails or returns the caller's own same-named Service. With the cluster's normal DNS settings, a name that includes the namespace, such as payments.finance, reaches the Service in its own namespace, and the full name with the cluster domain does not rely on those settings. A lookup checks the name: a normal Service can continue to resolve while all of its ready backends are gone, so missing backends do not explain a failed lookup.",
    workedExample: {
      title: 'Two Services named payments',
      language: 'text',
      code:
        'Services        payments in default, payments in finance\n' +
        'Client DNS      the cluster\'s normal settings\n' +
        'From default    payments           -> can select the payments Service in default\n' +
        'From default    payments.finance   -> the payments Service in finance',
      takeaway:
        'From default, the bare name can select the local Service, while payments.finance names the namespace of the intended one.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r2-short-name-own-namespace-q1',
        prompt:
          "Your client Pod in the default namespace requests http://catalog:8080/ with the cluster's normal DNS settings, and the name lookup fails. The catalog Service is a ClusterIP Service in the shop namespace, and default has no Service named catalog. What explains the failed lookup?",
        options: [
          {
            id: 'a',
            label: "A bare name is completed with the caller's namespace first",
            correct: true,
            explanation:
              "The bare name catalog is completed with the caller's own namespace first, so the client in default does not find the Service in shop. A name with the namespace, catalog.shop, points at it.",
          },
          {
            id: 'b',
            label: 'The catalog Service has no ready Pods behind it',
            correct: false,
            explanation:
              'A normal Service can continue to resolve while all of its ready backends are gone, so missing backends would not make the lookup fail.',
          },
          {
            id: 'c',
            label: 'DNS keeps each Service name private to its namespace',
            correct: false,
            explanation:
              'With the normal DNS settings, a client in another namespace can reach the Service with a name that includes its namespace, such as catalog.shop, or with the full name and the cluster domain.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DNS.anchor,
    parentSectionTitle: SECTION_DNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DNS_POD_SERVICE, DEBUG_SERVICE, SERVICE],
  },
  {
    id: 'k8s-basics-1-5-r2-first-broken-link',
    number: 6,
    title: 'Find the First Broken Link',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Your requests through a Service fail, and you need the first broken link. A request through a Service crosses separate links: the client resolves a name to the Service address, the selector chooses Pods by label, selected Pods appear as endpoints and ordinary Service routing uses the ready ones, and the Service maps its port to a backend port. When the selector matches no Pods, the EndpointSlices list no endpoints while DNS still resolves the Service. A selected Pod that is not ready can appear in the slices with ready set to false. When the Pods are ready but targetPort no longer matches the listener, the slices still list ready endpoints, and requests to the slice port fail.',
    workedExample: {
      title: 'The name works, the slices are empty',
      language: 'text',
      code:
        'Service selector   app: payments\n' +
        'Pod labels         app: payment\n' +
        'Name lookup        resolves to the Service cluster IP\n' +
        'EndpointSlices     no endpoints',
      takeaway:
        'The lookup works, but the selector value differs from the Pod label, so the slices list no endpoints.',
    },
    checks: [
      {
        id: 'k8s-basics-1-5-r2-first-broken-link-q1',
        prompt:
          'Your Service requires app: frontend and tier: web. Its Pods carry two labels, app: frontend and env: prod. The Service name resolves to its cluster IP, and its EndpointSlices list no endpoints. Which link does this evidence show broken first?',
        options: [
          {
            id: 'a',
            label: 'Mapping of the Service port to the Pods',
            correct: false,
            explanation:
              'These Pods lack tier: web, so the Service selects no Pods; the selector link breaks before the port mapping can matter.',
          },
          {
            id: 'b',
            label: 'Selection of the Pods by the Service',
            correct: true,
            explanation:
              "A Service selects a Pod only when every selector key and value occurs in the Pod's labels. These Pods lack tier: web, so the slices list no endpoints.",
          },
          {
            id: 'c',
            label: 'Readiness of the Pods behind the Service',
            correct: false,
            explanation:
              'A selected Pod that is not ready can appear in the slices with ready set to false. These Pods lack tier: web, so the Service selects no Pods.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-5-r2-first-broken-link-q2',
        prompt:
          'Your Service selects app: catalog, and the catalog Pods carry that label. DNS returns the cluster IP. The slices list three endpoints, each with ready set to false. Does ordinary Service traffic reach these Pods?',
        options: [
          {
            id: 'a',
            label: 'Yes, ordinary traffic reaches listed endpoints, ready or not',
            correct: false,
            explanation:
              'An endpoint can be present in a slice with readiness set to false, and ordinary Service routing uses ready endpoints. A listed endpoint shows that the selector link works.',
          },
          {
            id: 'b',
            label: 'Yes, ordinary traffic follows the resolved name',
            correct: false,
            explanation:
              'A normal Service can continue to resolve while all of its ready backends are gone, so the DNS answer does not show traffic reaching them.',
          },
          {
            id: 'c',
            label: 'No, ordinary routing uses ready endpoints',
            correct: true,
            explanation:
              'Ordinary Service routing uses ready endpoints, so these Pods receive no ordinary Service traffic. The selector link works, and the broken link is readiness.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DIAGNOSE.anchor,
    parentSectionTitle: SECTION_DIAGNOSE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      DNS_POD_SERVICE,
      DEBUG_SERVICE,
      ENDPOINT_SLICES,
      SERVICE,
      PROBES,
      LABELS,
      DESCRIBE,
      KUBECTL_GET,
      VIRTUAL_IPS,
      PROBER,
      POD_LIFECYCLE,
      CONFIGURE_PROBES,
      CORE_TYPES,
    ],
  },
];

export const KUBERNETES_BASICS_MODULE_1_5_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.5',
  title: 'Services',
  subtitle: 'Give clients a stable name, match Pods and ports, pick an entry point, and find the first broken link.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.5: Services - Stable Networking',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
