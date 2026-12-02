/**
 * Daily Dojo pack: eight units derived from CKA Module 3.2 (Endpoints & EndpointSlices),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_3_2_PARENT_PATH = '/k8s/cka/part3-services-networking/module-3.2-endpoints/';
export const CKA_MODULE_3_2_PARENT_TITLE = 'Module 3.2: Endpoints & EndpointSlices';
export const CKA_MODULE_3_2_LAB_ID = 'cka-3.2-endpoints';
export const CKA_MODULE_3_2_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.2-endpoints';

const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const ENDPOINT_SLICE_CONDITIONS = {
  title: 'Kubernetes Docs: EndpointSlice conditions',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions',
};
const ENDPOINT_SLICE_MIRRORING = {
  title: 'Kubernetes Docs: EndpointSlice mirroring',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-mirroring',
};
const SERVICE_ENDPOINTS_DEPRECATED = {
  title: 'Kubernetes Docs: Endpoints (deprecated)',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/#endpoints',
};
const SERVICES_WITHOUT_SELECTORS = {
  title: 'Kubernetes Docs: Services without selectors',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors',
};
const HEADLESS_SERVICES = {
  title: 'Kubernetes Docs: Headless Services',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/#headless-services',
};
const DNS_FOR_SERVICES = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const TRAFFIC_DISTRIBUTION = {
  title: 'Kubernetes Docs: Traffic distribution control',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution',
};
const TOPOLOGY_AWARE_ROUTING = {
  title: 'Kubernetes Docs: Topology Aware Routing',
  url: 'https://kubernetes.io/docs/concepts/services-networking/topology-aware-routing/',
};
const DEBUG_SERVICES = {
  title: 'Kubernetes Docs: Debug Services',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
};
const PROBES = {
  title: 'Kubernetes Docs: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
};

export const CKA_MODULE_3_2_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-3-2-endpoint-chain',
    number: 1,
    title: 'Follow the Chain from Service to Ready Endpoint',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A Service is a stable name and usually a virtual IP; its endpoints are the current answer to "where should traffic go right now?". In kube-controller-manager, the EndpointSlice controller watches Services and Pods and writes EndpointSlices, which kube-proxy and cluster DNS read. A second controller still maintains the deprecated v1 Endpoints object for each Service with a selector. A Pod becomes an endpoint when four links hold: the Service exists in that namespace, its selector matches the Pod labels, the Pod has an IP, and readiness lets the endpoint be ready. A Pod that fails readiness stays listed with ready false; a deleted Pod is marked terminating until it is gone. Diagnose by asking which link broke, not by restarting things.',
    workedExample: {
      title: 'The four links, one command each',
      language: 'bash',
      code: [
        'kubectl get svc web-svc                                              # 1. the Service exists here',
        "kubectl get svc web-svc -o jsonpath='{.spec.selector}{\"\\n\"}'       # 2. what it selects",
        'kubectl get pods -l app=web -o wide                                  # 3. matching Pods and their IPs',
        'kubectl describe endpointslices -l kubernetes.io/service-name=web-svc  # 4. Ready per endpoint',
      ].join('\n'),
      takeaway:
        'kubectl get svc can look perfect while the endpoint set is empty or not ready; the slice is where the chain shows its break.',
    },
    checks: [
      {
        id: 'cka-3-2-endpoint-chain-q1',
        prompt: 'Which component writes the EndpointSlices that kube-proxy uses to route a selector Service?',
        options: [
          {
            id: 'a',
            label: 'The EndpointSlice controller in kube-controller-manager.',
            correct: true,
            explanation:
              'Correct. It watches Services and Pods and writes the slices; kube-proxy and DNS only read them.',
          },
          {
            id: 'b',
            label: 'kube-proxy on each node, from the Pods it sees running.',
            correct: false,
            explanation: 'kube-proxy consumes EndpointSlices to program routing; it does not create them.',
          },
          {
            id: 'c',
            label: 'The kubelet, when the container starts.',
            correct: false,
            explanation:
              'The kubelet reports Pod status, including readiness, but the endpoint objects come from a controller.',
          },
        ],
      },
    ],
    parentAnchor: '12-endpoint-lifecycle',
    parentSectionTitle: '1.2 Endpoint Lifecycle',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [ENDPOINT_SLICES, DEBUG_SERVICES],
  },
  {
    id: 'cka-3-2-legacy-endpoints',
    number: 2,
    title: 'Read the Deprecated Endpoints View Without Trusting It',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'The v1 Endpoints API has been deprecated since Kubernetes v1.33 and is still served. Every request for it comes back with an API server warning, so kubectl get endpoints prints "Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice" before its table. The object has three problems: it cannot represent a dual-stack Service, it lacks data that features such as trafficDistribution need, and the Endpoints controller stores at most 1000 endpoints in it. Above that the controller truncates it and adds the annotation endpoints.kubernetes.io/over-capacity: truncated, so any tool that reads only this object sees part of the backend set while kube-proxy, which reads EndpointSlices, still routes to all of it. Its ENDPOINTS column shows only ready addresses as ip:port, and <none> when the object has no subsets.',
    workedExample: {
      title: 'What the legacy command prints on a 1.37 cluster',
      language: 'text',
      code: [
        '$ kubectl get endpoints web',
        'Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice',
        'NAME   ENDPOINTS                                 AGE',
        'web    10.244.0.5:80,10.244.0.6:80,10.244.0.7:80   3m',
      ].join('\n'),
      takeaway:
        'Use the legacy view only as a quick glance; base the diagnosis on EndpointSlices, which kube-proxy actually reads.',
    },
    checks: [
      {
        id: 'cka-3-2-legacy-endpoints-q1',
        prompt:
          'A Service has 1,400 ready Pods. Its Endpoints object carries endpoints.kubernetes.io/over-capacity: truncated. What does kube-proxy route to?',
        options: [
          {
            id: 'a',
            label: 'All 1,400 Pods, because kube-proxy reads EndpointSlices.',
            correct: true,
            explanation:
              'Correct. Truncation affects only the legacy object and the tools that read it; the slices hold every endpoint.',
          },
          {
            id: 'b',
            label: 'Only the 1,000 Pods listed in the Endpoints object.',
            correct: false,
            explanation:
              'That is what a legacy reader such as an old ingress controller would see, not what kube-proxy uses.',
          },
        ],
      },
    ],
    parentAnchor: '13-viewing-endpoints',
    parentSectionTitle: '1.3 Viewing Endpoints',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [SERVICE_ENDPOINTS_DEPRECATED, ENDPOINT_SLICES],
  },
  {
    id: 'cka-3-2-slice-anatomy',
    number: 3,
    title: 'Read an EndpointSlice: Labels, Address Type, Ports',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An EndpointSlice (discovery.k8s.io/v1) belongs to a Service through the label kubernetes.io/service-name, so list slices with that label instead of copying a generated name. The label endpointslice.kubernetes.io/managed-by says who maintains it: the built-in controller writes endpointslice-controller.k8s.io. Each slice has one addressType, IPv4 or IPv6, so a dual-stack Service gets at least two slices. Its ports are the backend target ports. By default the controller keeps at most 100 endpoints per slice (the --max-endpoints-per-slice flag allows up to 1000) and adds a slice only when the existing ones are full. A selector Service with no matching Pods still has one slice with no ports and no endpoints. The kubectl get table prints every address, ready or not, and <unset> for an empty list, so it never proves readiness on its own.',
    workedExample: {
      title: 'List by label, then read the managed-by value',
      language: 'bash',
      code: [
        'kubectl get endpointslices -l kubernetes.io/service-name=web',
        '# NAME        ADDRESSTYPE   PORTS   ENDPOINTS                          AGE',
        '# web-8xk2p   IPv4          80      10.244.0.5,10.244.0.6,10.244.0.7   3m',
        'kubectl get endpointslices -l kubernetes.io/service-name=web \\',
        "  -o jsonpath='{.items[*].metadata.labels.endpointslice\\.kubernetes\\.io/managed-by}{\"\\n\"}'",
        '# endpointslice-controller.k8s.io',
      ].join('\n'),
      takeaway:
        'The service-name label finds every slice of a Service, and managed-by tells you whether a controller or a person owns its contents.',
    },
    checks: [
      {
        id: 'cka-3-2-slice-anatomy-q1',
        prompt:
          'kubectl get endpointslices -l kubernetes.io/service-name=api shows one slice with PORTS <unset> and ENDPOINTS <unset>. What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'The Service has a selector, but no Pod with an IP matches it.',
            correct: true,
            explanation:
              'Correct. The controller keeps one empty placeholder slice for a selector Service that selects nothing.',
          },
          {
            id: 'b',
            label: 'The Service has no selector, so the controller created an empty slice for you to fill.',
            correct: false,
            explanation: 'A Service without a selector gets no slices at all from the control plane.',
          },
          {
            id: 'c',
            label: 'Every selected Pod is failing its readiness probe.',
            correct: false,
            explanation: 'Not-ready Pods are still listed as addresses, with ready false; the list would not be empty.',
          },
        ],
      },
    ],
    parentAnchor: '22-endpointslice-structure',
    parentSectionTitle: '2.2 EndpointSlice Structure',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [ENDPOINT_SLICES],
  },
  {
    id: 'cka-3-2-empty-slice-diagnosis',
    number: 4,
    title: 'Diagnose a Service With No Endpoints',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'When a Service answers nothing, check its endpoints before logs or kube-proxy rules. Start with kubectl get endpointslices -l kubernetes.io/service-name=<svc>. If ENDPOINTS is <unset>, no Pod is selected: read the Service selector, list Pods with exactly that selector, and compare with kubectl get pods --show-labels. The usual causes are a template label that changed, Pods in another namespace (a Service selects only its own namespace), or Pods with no IP yet. If addresses are listed, selection works and the question becomes readiness, ports or conditions, so describe the slices. Fix the link that broke: kubectl set selector service <svc> app=web changes the selector in place, and kubectl expose copies a Deployment selector. Note that kubectl create service clusterip <name> writes the selector app=<name>.',
    workedExample: {
      title: 'Selector says one thing, Pods say another',
      language: 'bash',
      code: [
        "kubectl get svc broken -o jsonpath='{.spec.selector}{\"\\n\"}'",
        '# {"app":"broken"}',
        'kubectl get pods -l app=broken',
        '# No resources found in endpoints-lab namespace.',
        'kubectl get pods --show-labels    # the Pods are labelled app=web',
        'kubectl set selector service broken app=web',
        '# service/broken selector updated',
      ].join('\n'),
      takeaway:
        'An empty slice is a selection problem; a slice full of not-ready addresses is a readiness problem. Name which one before you change anything.',
    },
    checks: [
      {
        id: 'cka-3-2-empty-slice-diagnosis-q1',
        prompt:
          'Pods labelled app=web run in namespace shop; the Service web in namespace default selects app=web and has no endpoints. Why?',
        options: [
          {
            id: 'a',
            label: 'A Service selects Pods only in its own namespace.',
            correct: true,
            explanation: 'Correct. Create the Service in shop, or run the Pods in default; labels do not cross namespaces.',
          },
          {
            id: 'b',
            label: 'kube-proxy has not synced its rules yet.',
            correct: false,
            explanation: 'kube-proxy rules follow the endpoints; here the controller has selected nothing to route to.',
          },
        ],
      },
    ],
    parentAnchor: '33-debugging-workflow',
    parentSectionTitle: '3.3 Debugging Workflow',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [DEBUG_SERVICES, ENDPOINT_SLICES],
  },
  {
    id: 'cka-3-2-conditions',
    number: 5,
    title: 'Ready, Serving, Terminating: What Routes',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Each endpoint in a slice carries three conditions. For Pods, serving is the Pod Ready condition, terminating turns true once the Pod is deleted, and ready is normally serving and not terminating. kube-proxy sends new connections to ready endpoints. It ignores terminating ones, except that when no ready endpoint is left for that Service port (across the cluster, or on the node handling the traffic under a Local policy) it falls back to those that are serving and terminating, so a rollout does not drop traffic outright. A Service with publishNotReadyAddresses: true makes the controller mark every selected Pod ready whatever its probes say; that suits peer discovery for a StatefulSet, not a client-facing Service. A missing condition has a meaning too: the API reads nil ready or serving as true and nil terminating as false, for every endpoint, so a hand-written slice that omits conditions receives traffic.',
    workedExample: {
      title: 'One drained Pod, read exactly',
      language: 'bash',
      code: [
        'kubectl get endpointslices -l kubernetes.io/service-name=web \\',
        "  -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{\"\\n\"}{end}'",
        '# web-6d9f7c8b5d-4kq2x ready=false serving=false terminating=false',
        '# web-6d9f7c8b5d-9xw7m ready=true serving=true terminating=false',
        '# web-6d9f7c8b5d-tz5vn ready=true serving=true terminating=false',
      ].join('\n'),
      takeaway:
        'A failing readiness probe keeps the address in the slice and removes it from routing; it never restarts the container.',
    },
    checks: [
      {
        id: 'cka-3-2-conditions-q1',
        prompt:
          'A Service sets publishNotReadyAddresses: true and one selected Pod fails its readiness probe. What do its conditions read?',
        options: [
          {
            id: 'a',
            label: 'ready true, serving false: kube-proxy would send it traffic.',
            correct: true,
            explanation:
              'Correct. The field forces ready to true, while serving still reports the failing probe.',
          },
          {
            id: 'b',
            label: 'ready false, serving false: the field only affects DNS.',
            correct: false,
            explanation: 'The controller sets ready true for every selected Pod, which kube-proxy and DNS both honour.',
          },
        ],
      },
      {
        id: 'cka-3-2-conditions-q2',
        prompt: 'A hand-written EndpointSlice endpoint has no conditions block. Does kube-proxy route to it?',
        options: [
          {
            id: 'a',
            label: 'Yes: a missing ready or serving condition counts as true.',
            correct: true,
            explanation: 'Correct. Write ready: false explicitly for an address that must not receive traffic.',
          },
          {
            id: 'b',
            label: 'No: only controller-made endpoints get the defaults.',
            correct: false,
            explanation: 'kube-proxy applies the nil-as-true reading to every endpoint, whoever wrote the slice.',
          },
        ],
      },
    ],
    parentAnchor: '34-endpoints-with-notready-pods-and-endpointslice-conditions',
    parentSectionTitle: '3.4 Endpoints with NotReady Pods and EndpointSlice Conditions',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [ENDPOINT_SLICE_CONDITIONS, PROBES],
  },
  {
    id: 'cka-3-2-manual-slice',
    number: 6,
    title: 'Back a Selectorless Service With Your Own EndpointSlice',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'A Service without a selector gets no EndpointSlices from the control plane, which lets you give an external database or appliance a stable in-cluster name. Create the slice yourself: any unique name, the label kubernetes.io/service-name set to the Service name, and endpointslice.kubernetes.io/managed-by set to a value of your own, such as staff, never the controller value. The slice port name must match the Service port name, and its port is where the backend really listens. Addresses must not be loopback, link-local or another Service ClusterIP. The older form, an Endpoints object with the Service name, still works because a deprecated mirroring controller copies it into slices managed by endpointslicemirroring-controller.k8s.io; nothing copies the other way, so a Service you back with a slice has no Endpoints object at all.',
    workedExample: {
      title: 'A manual slice for an external database',
      language: 'yaml',
      code: [
        'apiVersion: discovery.k8s.io/v1',
        'kind: EndpointSlice',
        'metadata:',
        '  name: external-db-1',
        '  labels:',
        '    kubernetes.io/service-name: external-db',
        '    endpointslice.kubernetes.io/managed-by: staff',
        'addressType: IPv4',
        'ports:',
        '- name: postgres        # same name as the Service port',
        '  protocol: TCP',
        '  port: 5432',
        'endpoints:',
        '- addresses: ["192.168.1.100"]',
        '  conditions:',
        '    ready: true',
      ].join('\n'),
      takeaway:
        'Kubernetes will not notice when that address moves or dies; the owner named in managed-by keeps the slice current.',
    },
    checks: [
      {
        id: 'cka-3-2-manual-slice-q1',
        prompt:
          'Traffic reaches a selectorless Service backed by a manual EndpointSlice, yet kubectl get endpoints for it returns NotFound. What is wrong?',
        options: [
          {
            id: 'a',
            label: 'Nothing: no controller creates an Endpoints object from a hand-written slice.',
            correct: true,
            explanation:
              'Correct. Mirroring runs only from Endpoints to slices, which is why the legacy view is no diagnosis.',
          },
          {
            id: 'b',
            label: 'The slice is missing the kubernetes.io/service-name label.',
            correct: false,
            explanation: 'Without that label kube-proxy would not link the slice to the Service, and traffic would fail.',
          },
        ],
      },
    ],
    parentAnchor: '42-creating-a-manual-endpointslice',
    parentSectionTitle: '4.2 Creating a Manual EndpointSlice',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [SERVICES_WITHOUT_SELECTORS, ENDPOINT_SLICE_MIRRORING],
  },
  {
    id: 'cka-3-2-headless',
    number: 7,
    title: 'Headless Services: DNS Returns the Pods',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A headless Service sets clusterIP: None. It gets no virtual IP, kube-proxy ignores it, and cluster DNS answers its name with one A or AAAA record per ready endpoint, so the client chooses a backend itself. With a selector, the control plane still writes EndpointSlices and DNS answers from them; without one, DNS answers from the slices you create, and the Service port must equal its targetPort. For a StatefulSet that names the headless Service in serviceName, each Pod gets a hostname and that Service as subdomain, the slice records the hostname, and DNS serves per-Pod names such as kafka-0.kafka-headless.default.svc.cluster.local. DNS returns only ready endpoints unless the Service sets publishNotReadyAddresses. Test from inside the cluster: BusyBox nslookup prints the answers, but its exit code is unreliable. A kubeadm CoreDNS caches no answers for the cluster domain, so a fresh lookup follows the slice within seconds; the 30-second record TTL matters only to caches downstream of it.',
    workedExample: {
      title: 'Normal and headless names for the same Pods',
      language: 'bash',
      code: [
        'kubectl exec client -- nslookup web.endpoints-lab.svc.cluster.local',
        '# Address: 10.96.112.40          one ClusterIP',
        'kubectl exec client -- nslookup web-headless.endpoints-lab.svc.cluster.local',
        '# Address: 10.244.0.5',
        '# Address: 10.244.0.6',
        '# Address: 10.244.0.7          one record per ready Pod',
      ].join('\n'),
      takeaway:
        'Choose headless when backend identity is part of the protocol; for interchangeable replicas a ClusterIP keeps clients simpler.',
    },
    checks: [
      {
        id: 'cka-3-2-headless-q1',
        prompt:
          'Three Pods back a headless Service and one fails readiness. How many A records does a direct lookup of its name return once CoreDNS has processed the EndpointSlice update, with publishNotReadyAddresses unset?',
        options: [
          {
            id: 'a',
            label: 'Two: DNS publishes only ready endpoints.',
            correct: true,
            explanation:
              'Correct. Unless publishNotReadyAddresses is set, the not-ready Pod drops out of the answer.',
          },
          {
            id: 'b',
            label: 'Three: headless DNS lists every selected Pod.',
            correct: false,
            explanation: 'That happens only with publishNotReadyAddresses: true, used for StatefulSet peer discovery.',
          },
        ],
      },
    ],
    parentAnchor: '54-headless-service-endpoints',
    parentSectionTitle: '5.4 Headless Service Endpoints',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [HEADLESS_SERVICES, DNS_FOR_SERVICES],
  },
  {
    id: 'cka-3-2-traffic-distribution',
    number: 8,
    title: 'Prefer Nearby Endpoints: trafficDistribution and Hints',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      "Slices record each endpoint's nodeName and, when the node has a topology.kubernetes.io/zone label, its zone. A Service can ask for locality two ways. The field spec.trafficDistribution: PreferSameZone sends each zone's clients to that zone's endpoints and leaves the zone only when it has none; PreferSameNode prefers the client's node, then its zone, then the whole cluster. PreferClose is a deprecated alias for PreferSameZone. The older annotation service.kubernetes.io/topology-mode: Auto spreads endpoints over zones in proportion to allocatable CPU and sets no hints when that would be unsafe, for example with fewer endpoints than zones; when set to Auto it wins over the field. The controller writes hints.forZones or hints.forNodes, and kube-proxy filters by them. A Local internal or external traffic policy wins over trafficDistribution, and avoiding overload with the field is your job.",
    workedExample: {
      title: 'Ask for same-zone routing on a Service',
      language: 'yaml',
      code: [
        'apiVersion: v1',
        'kind: Service',
        'metadata:',
        '  name: web',
        'spec:',
        '  selector:',
        '    app: web',
        '  ports:',
        '  - port: 80',
        '  trafficDistribution: PreferSameZone',
      ].join('\n'),
      takeaway:
        "Locality is a preference, not a boundary: spread enough endpoints into every zone, or one zone's traffic can overload its few Pods.",
    },
    checks: [
      {
        id: 'cka-3-2-traffic-distribution-q1',
        prompt:
          'A Service has trafficDistribution: PreferSameZone and internalTrafficPolicy: Local. Where does in-cluster traffic go?',
        options: [
          {
            id: 'a',
            label:
              "Only to endpoints on the client's node (ready ones, or serving-and-terminating ones when none is ready); the Local policy wins.",
            correct: true,
            explanation:
              'Correct. A Local traffic policy takes precedence over trafficDistribution for that kind of traffic.',
          },
          {
            id: 'b',
            label: "To endpoints in the client's zone, falling back to the cluster.",
            correct: false,
            explanation: 'That is PreferSameZone alone; the stricter Local policy overrides it here.',
          },
        ],
      },
    ],
    parentAnchor: '62-enabling-topology-aware-routing',
    parentSectionTitle: '6.2 Enabling Topology-Aware Routing',
    labId: CKA_MODULE_3_2_LAB_ID,
    labUrl: CKA_MODULE_3_2_LAB_URL,
    sources: [TRAFFIC_DISTRIBUTION, TOPOLOGY_AWARE_ROUTING],
  },
];

export const CKA_MODULE_3_2_PACK: DailyPack = {
  id: 'cka-module-3.2',
  title: 'CKA Endpoints and EndpointSlices',
  subtitle:
    'Eight 3–5 minute units from CKA Module 3.2 — the endpoint chain, the deprecated Endpoints view, slice anatomy and conditions, empty-slice diagnosis, manual slices, headless DNS and traffic distribution.',
  parentModulePath: CKA_MODULE_3_2_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_3_2_PARENT_TITLE,
  labId: CKA_MODULE_3_2_LAB_ID,
  labUrl: CKA_MODULE_3_2_LAB_URL,
  units: CKA_MODULE_3_2_UNITS,
};
