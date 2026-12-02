/**
 * Daily Dojo pack: eight units derived from CKA Module 5.6 (Service Troubleshooting), renewed for
 * Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_5_6_PARENT_PATH = '/k8s/cka/part5-troubleshooting/module-5.6-services/';
export const CKA_MODULE_5_6_PARENT_TITLE = 'Module 5.6: Service Troubleshooting';
export const CKA_MODULE_5_6_LAB_ID = 'cka-5.6-services';
export const CKA_MODULE_5_6_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-5.6-services';

const SECTION_CLUSTERIP = 'Part 2: Diagnose ClusterIP from Endpoints Backward';
const SECTION_NODEPORT = 'Part 3: Debug NodePort and External Traffic Policy';
const SECTION_LOADBALANCER = 'Part 4: Diagnose LoadBalancer Without Blaming the App';
const SECTION_INGRESS = 'Part 5: Troubleshoot Ingress as a Controller-Backed Route';
const SECTION_KUBE_PROXY = 'Part 6: Check kube-proxy When the Pattern Is Node-Scoped or Cluster-Wide';

const SERVICE = {
  title: 'Kubernetes Docs: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const DEBUG_SERVICE = {
  title: 'Kubernetes Docs: Debug Services',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const VIRTUAL_IPS = {
  title: 'Kubernetes Docs: Virtual IPs and Service Proxies',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/',
};
const SOURCE_IP = {
  title: 'Kubernetes Docs: Using Source IP',
  url: 'https://kubernetes.io/docs/tutorials/services/source-ip/',
};
const INGRESS = {
  title: 'Kubernetes Docs: Ingress',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/',
};
const CLOUD_CONTROLLER = {
  title: 'Kubernetes Docs: Cloud Controller Manager',
  url: 'https://kubernetes.io/docs/concepts/architecture/cloud-controller/',
};

export const CKA_MODULE_5_6_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-5-6-endpoints-first',
    number: 1,
    title: 'Start From the Endpoints',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A Service object only describes intent. Traffic flows only when its selector matches pods, those pods have IPs and are Ready, and their addresses appear in the Service\'s EndpointSlices. So the first check for a failing Service is its endpoint list, not kube-proxy or the cloud console. An empty list, which the EndpointSlice table prints as <unset>, means the selector matches no pod with an IP. A selector is a map of exact key-value pairs: app: backend does not match app.kubernetes.io/name: backend or app: backend-api. Compare the Service selector with the pod labels key by key. Empty endpoints have a recognisable symptom: kube-proxy in its default iptables mode installs a REJECT rule for a Service with no endpoints, so clients get an immediate connection refused rather than a timeout. Restarting the Deployment changes nothing, because the pods were never the problem.',
    workedExample: {
      title: 'Selector against labels',
      language: 'bash',
      code: [
        'kubectl get endpointslices -l kubernetes.io/service-name=backend-api',
        "kubectl get svc backend-api -o jsonpath='{.spec.selector}{\"\\n\"}'",
        'kubectl get pods --show-labels',
      ].join('\n'),
      takeaway:
        'ENDPOINTS <unset> plus a selector no pod carries is the whole diagnosis: fix the selector or the labels, then re-read the endpoints.',
    },
    checks: [
      {
        id: 'cka-5-6-endpoints-first-q1',
        prompt:
          'A Service resolves by DNS, its EndpointSlice shows ENDPOINTS <unset>, and clients get "Connection refused". What do you check next?',
        options: [
          {
            id: 'a',
            label: 'Compare the Service selector with the pod labels.',
            correct: true,
            explanation:
              'Correct. No endpoints means the selector matches no pod with an IP, and the refusal is kube-proxy rejecting a Service with no endpoints.',
          },
          {
            id: 'b',
            label: 'Restart kube-proxy on every node, because the refusal comes from kube-proxy.',
            correct: false,
            explanation:
              'kube-proxy is doing exactly what the API tells it: there are no endpoints to forward to. Restarting it leaves the selector broken.',
          },
        ],
      },
    ],
    parentAnchor: 'part-2-diagnose-clusterip-from-endpoints-backward',
    parentSectionTitle: SECTION_CLUSTERIP,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [DEBUG_SERVICE, ENDPOINT_SLICES],
  },
  {
    id: 'cka-5-6-endpointslice-reading',
    number: 2,
    title: 'Read EndpointSlices, Not Endpoints',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The v1 Endpoints API has been deprecated since Kubernetes 1.33. It cannot represent dual-stack Services, lacks the data that newer features such as trafficDistribution need, and truncates Services with more than 1000 endpoints. On the exam version, kubectl get endpoints still answers, but kubectl first prints the API server\'s warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice. Read endpoints from EndpointSlices, selected by the kubernetes.io/service-name label. Then read them carefully. A selected pod that has an IP is listed even while it is not Ready; its ready condition is false and kube-proxy sends it no new connections. The kubectl get table prints addresses without their conditions, so a populated ENDPOINTS column does not prove a ready backend. kubectl describe or -o yaml shows the ready, serving and terminating conditions for each endpoint.',
    workedExample: {
      title: 'Addresses and their readiness',
      language: 'bash',
      code: [
        'kubectl get endpointslices -l kubernetes.io/service-name=web',
        "kubectl describe endpointslices -l kubernetes.io/service-name=web | grep -E 'Addresses|Ready'",
      ].join('\n'),
      takeaway:
        'Two addresses with Ready: false explain refused connections that the short table hides. Fix the readiness probe or the application, not the Service.',
    },
    checks: [
      {
        id: 'cka-5-6-endpointslice-reading-q1',
        prompt:
          'The EndpointSlice table lists two pod IPs for a Service, yet every request is refused. What is the most useful next command?',
        options: [
          {
            id: 'a',
            label: 'kubectl get endpoints <service>, because the older API shows more detail.',
            correct: false,
            explanation:
              'The Endpoints API is deprecated and prints a warning; it adds nothing the EndpointSlice conditions do not already show.',
          },
          {
            id: 'b',
            label: 'kubectl describe endpointslices -l kubernetes.io/service-name=<service>, to read each Ready condition.',
            correct: true,
            explanation:
              'Correct. Pods that are not Ready stay listed with ready: false, and only describe or -o yaml shows that condition.',
          },
        ],
      },
    ],
    parentAnchor: 'part-2-diagnose-clusterip-from-endpoints-backward',
    parentSectionTitle: SECTION_CLUSTERIP,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [ENDPOINT_SLICES, SERVICE],
  },
  {
    id: 'cka-5-6-target-port',
    number: 3,
    title: 'Populated Endpoints, Wrong targetPort',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A Service has two port concepts. port is what clients use when they talk to the Service. targetPort is where the connection goes on each selected pod. Endpoint publication depends on selection and readiness, not on whether anything listens on targetPort, so a Service pointing at a closed port still has a full endpoint list. That is what makes the fault easy to miss: the endpoints look healthy and the Service still fails. Separate the two with direct tests from a client pod: the pod IP on the declared targetPort, then the pod IP on the port the container actually listens on. If the first is refused and the second answers, the Service mapping is wrong. A named targetPort adds a lookup: Kubernetes resolves the name against each pod\'s container ports, so a misspelt name fails the same way.',
    workedExample: {
      title: 'Prove the port, then fix the Service',
      language: 'bash',
      code: [
        'kubectl exec client -- wget -qO- --timeout=2 http://<pod-ip>:8080   # declared targetPort: refused',
        'kubectl exec client -- wget -qO- --timeout=2 http://<pod-ip>:80     # container listener: answers',
        'kubectl patch svc wrong-port -p \'{"spec":{"ports":[{"port":80,"targetPort":80}]}}\'',
      ].join('\n'),
      takeaway: 'Endpoints prove selection and readiness. Only a direct port test proves the listener.',
    },
    checks: [
      {
        id: 'cka-5-6-target-port-q1',
        prompt:
          'nginx listens on 80, the Service has port 80 and targetPort 8080, and both pods are Ready. What does the EndpointSlice show?',
        options: [
          {
            id: 'a',
            label: 'No endpoints, because nothing listens on 8080.',
            correct: false,
            explanation: 'Endpoint publication does not test the listener. Selected, ready pods are listed whatever targetPort says.',
          },
          {
            id: 'b',
            label: 'Both pod IPs on port 8080.',
            correct: true,
            explanation:
              'Correct. The endpoints are populated with the target port, and traffic is refused at the pods. Patch targetPort to 80.',
          },
        ],
      },
    ],
    parentAnchor: 'part-2-diagnose-clusterip-from-endpoints-backward',
    parentSectionTitle: SECTION_CLUSTERIP,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [SERVICE, DEBUG_SERVICE],
  },
  {
    id: 'cka-5-6-nodeport-inside-out',
    number: 4,
    title: 'Test NodePort From the Inside Out',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A NodePort Service builds on its ClusterIP: the same selector, endpoints and target port, plus a port from the default range 30000-32767 opened on every node. So prove the ClusterIP first, then a node address and node port from inside the cluster, then the same address from the real client network. If a pod reaches the node port and a laptop times out, Kubernetes routing works and the missing layer is a route, host firewall, security group or VPN. State the source network and the node address together, because nodes often carry internal and external addresses. Two details change what answers. In iptables mode NodePorts are served on all of a node\'s local addresses by default; in nftables mode only on its primary IPs, and kube-proxy nodePortAddresses changes either. And with the default externalTrafficPolicy Cluster, NodePort traffic is source-NATed, so the backend logs a node address instead of the client\'s.',
    workedExample: {
      title: 'Node address and node port, from a pod',
      language: 'bash',
      code: [
        "NODE_PORT=$(kubectl get svc web-nodeport -o jsonpath='{.spec.ports[0].nodePort}')",
        'kubectl get nodes -o wide',
        'kubectl exec client -- wget -qO- --timeout=2 http://<node-internal-ip>:$NODE_PORT',
      ].join('\n'),
      takeaway:
        'Inside works, outside times out: look at the network between the client and the node, not at the Service.',
    },
    checks: [
      {
        id: 'cka-5-6-nodeport-inside-out-q1',
        prompt:
          'A pod reaches http://<node-ip>:30080, but a laptop on another network times out on the same URL. Where is the fault most likely?',
        options: [
          {
            id: 'a',
            label: 'In a route or firewall between the laptop and the node.',
            correct: true,
            explanation:
              'Correct. The in-cluster test proved the node port, kube-proxy and backend. The remaining layer is outside Kubernetes.',
          },
          {
            id: 'b',
            label: 'In the Service selector, which must be patched for external clients.',
            correct: false,
            explanation: 'Selectors do not depend on the client. The pod test already proved that the Service has working endpoints.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-debug-nodeport-and-external-traffic-policy',
    parentSectionTitle: SECTION_NODEPORT,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [SERVICE, SOURCE_IP],
  },
  {
    id: 'cka-5-6-traffic-policies',
    number: 5,
    title: 'Local Traffic Policies and trafficDistribution',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Three Service fields decide which endpoints receive traffic. externalTrafficPolicy: Local makes a node forward external traffic only to endpoints on itself, ready ones or, when none is ready, serving-and-terminating ones; it preserves the client source IP, but a node without a local endpoint does not forward the Service\'s external traffic. For a LoadBalancer Service, the healthCheckNodePort answers 503 on a node without a local ready endpoint so load balancers skip it, even while that node still forwards to a terminating endpoint that is serving. internalTrafficPolicy: Local does the same for in-cluster traffic: kube-proxy drops ClusterIP traffic from a node with no local endpoint, so the Service times out from some nodes only. trafficDistribution is a preference, not a guarantee: PreferSameZone and PreferSameNode favour nearby endpoints and fall back to the rest of the cluster. Both values have been GA since Kubernetes 1.35, where PreferClose became a deprecated alias for PreferSameZone. A Local traffic policy takes precedence over trafficDistribution. When failures depend on which node the client or the load balancer picked, read these fields and compare them with pod placement.',
    workedExample: {
      title: 'Fields, then placement',
      language: 'bash',
      code: [
        "kubectl get svc web -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy} dist={.spec.trafficDistribution}{\"\\n\"}'",
        'kubectl get pods -l app=web -o wide',
      ].join('\n'),
      takeaway: 'With a Local policy, only nodes that run a local backend serve that kind of traffic: a ready one, or one still serving while it terminates when none is ready.',
    },
    checks: [
      {
        id: 'cka-5-6-traffic-policies-q1',
        prompt:
          'A Service sets internalTrafficPolicy: Local. Clients on node-a reach it; clients on node-b, which runs no backend, time out. Why?',
        options: [
          {
            id: 'a',
            label: 'kube-proxy on node-b drops ClusterIP traffic because node-b has no local endpoint.',
            correct: true,
            explanation: 'Correct. Local routes in-cluster traffic only to node-local endpoints and drops it when there are none.',
          },
          {
            id: 'b',
            label: 'trafficDistribution must be set to PreferClose to enable cross-node routing.',
            correct: false,
            explanation:
              'PreferClose is a deprecated alias for PreferSameZone, and a Local traffic policy takes precedence over trafficDistribution anyway.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-debug-nodeport-and-external-traffic-policy',
    parentSectionTitle: SECTION_NODEPORT,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [VIRTUAL_IPS, SERVICE],
  },
  {
    id: 'cka-5-6-pending-loadbalancer',
    number: 6,
    title: 'A Pending LoadBalancer Is Infrastructure',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Kubernetes does not build external load balancers itself. A controller, usually the cloud controller manager or an implementation such as MetalLB on bare metal, provisions one and writes its address into the Service\'s .status.loadBalancer.ingress. Until something does, kubectl get svc prints <pending> in EXTERNAL-IP, however healthy the pods are. The ClusterIP and the node port underneath still work, which proves the application is fine. So read the request and its events first: is a controller running, did it record an error, is there quota or an address pool? Check spec.loadBalancerClass too. When it is set, the default implementation must ignore the Service, so a class nobody implements stays pending forever, and the field cannot be changed once set. Old manifests may also carry spec.loadBalancerIP, deprecated because its meaning varies between implementations; a provider that does not support it ignores it.',
    workedExample: {
      title: 'Request, class, status, events',
      language: 'bash',
      code: [
        'kubectl get svc web-lb',
        "kubectl get svc web-lb -o jsonpath='class={.spec.loadBalancerClass} status={.status.loadBalancer}{\"\\n\"}'",
        'kubectl get events --field-selector involvedObject.name=web-lb',
      ].join('\n'),
      takeaway: 'Pending plus no events means no controller picked the request up. Fix the implementation, not the pods.',
    },
    checks: [
      {
        id: 'cka-5-6-pending-loadbalancer-q1',
        prompt:
          'A LoadBalancer Service moved from a cloud cluster to a bare-metal cluster stays <pending>, while its node port serves traffic. What is the first fix to look for?',
        options: [
          {
            id: 'a',
            label: 'A load balancer implementation with an address pool, such as MetalLB.',
            correct: true,
            explanation:
              'Correct. Without a controller that fulfils LoadBalancer Services, nothing writes an address into the Service status.',
          },
          {
            id: 'b',
            label: 'A rollout restart of the backend Deployment.',
            correct: false,
            explanation: 'The working node port already proves the backends. Restarting them cannot provision an external address.',
          },
        ],
      },
    ],
    parentAnchor: 'part-4-diagnose-loadbalancer-without-blaming-the-app',
    parentSectionTitle: SECTION_LOADBALANCER,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [SERVICE, CLOUD_CONTROLLER],
  },
  {
    id: 'cka-5-6-ingress-response',
    number: 7,
    title: 'Name the Source of an Ingress Response',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Ingress is not a Service type. An Ingress is a set of HTTP rules, and only a running controller that serves its class turns them into routing. The Ingress API is generally available but frozen, and the Kubernetes project recommends Gateway API for new work. The community ingress-nginx controller was retired in March 2026, so troubleshoot whichever maintained controller the cluster runs. Read the response before changing anything. An empty ADDRESS on the Ingress means no controller has reconciled it, or the controller\'s own Service has no external address yet. A 404 usually means the request reached the controller but matched no host and path rule, often because a test by IP sent no Host header. A 503 usually means the rule matched but the backend Service has no usable endpoints, which sends you back to the ClusterIP checks. For HTTPS, use curl --resolve so the TLS handshake carries the server name.',
    workedExample: {
      title: 'Class, controller, then the request',
      language: 'bash',
      code: [
        'kubectl get ingressclass',
        "kubectl get ingress myapp -o jsonpath='{.spec.ingressClassName}{\"\\n\"}'",
        'curl -v -H "Host: myapp.example.com" http://<ingress-ip>/',
      ].join('\n'),
      takeaway: 'Match the class to a running controller, then test with the host the rule expects.',
    },
    checks: [
      {
        id: 'cka-5-6-ingress-response-q1',
        prompt:
          'curl http://<ingress-ip> returns 404, while the backend pods are Ready and the Service has endpoints. What do you try first?',
        options: [
          {
            id: 'a',
            label: 'Retry with -H "Host: <the rule\'s hostname>" and check ingressClassName.',
            correct: true,
            explanation:
              'Correct. A 404 from the controller usually means no host and path rule matched, and a bare IP request carries the wrong Host.',
          },
          {
            id: 'b',
            label: 'Recreate the backend Service, because 404 means it has no endpoints.',
            correct: false,
            explanation: 'Missing endpoints usually surface as a 503 after a rule matched. The endpoints here are already healthy.',
          },
        ],
      },
    ],
    parentAnchor: 'part-5-troubleshoot-ingress-as-a-controller-backed-route',
    parentSectionTitle: SECTION_INGRESS,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [INGRESS],
  },
  {
    id: 'cka-5-6-kube-proxy-node-scope',
    number: 8,
    title: 'When Failures Follow the Node, Check kube-proxy',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kube-proxy is a later suspect: for one Service with no endpoints or a wrong targetPort, it is doing exactly what the API says. It becomes the first suspect when the failing dimension is the node: many unrelated Services fail from clients on one node and work from others, or Service changes stop taking effect there. kube-proxy programs each node separately, so compare the same request from pods on two nodes, then inspect the kube-proxy pod on the failing node, its logs, and its rules with the tool for its mode. On Linux the modes are iptables, the default when none is set; nftables, GA since 1.33; and ipvs, deprecated since 1.35. A kube-proxy 1.37 started without an explicit mode logs a warning that the default will switch to nftables, while kubeadm 1.37 and kind write mode: iptables. Some clusters replace kube-proxy with their network plugin; then use that plugin\'s tooling.',
    workedExample: {
      title: 'The kube-proxy on the failing node',
      language: 'bash',
      code: [
        'kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide',
        "kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\\.conf}' | grep -E '^mode:'",
        "sudo iptables-save | grep '<namespace>/<service>'   # on the node, iptables mode",
      ].join('\n'),
      takeaway: 'One node failing for every Service is a node problem. Do not edit the Services.',
    },
    checks: [
      {
        id: 'cka-5-6-kube-proxy-node-scope-q1',
        prompt:
          'Pods on node-b time out against several unrelated ClusterIP Services that work from node-a. Which first step fits?',
        options: [
          {
            id: 'a',
            label: 'Patch each affected Service selector.',
            correct: false,
            explanation: 'Selectors do not depend on the client node. The shared failing dimension is node-b, not the Services.',
          },
          {
            id: 'b',
            label: 'Inspect the kube-proxy pod and its rules on node-b.',
            correct: true,
            explanation:
              'Correct. kube-proxy programs rules per node, so node-scoped failures across Services point at that node\'s kube-proxy or dataplane.',
          },
        ],
      },
    ],
    parentAnchor: 'part-6-check-kube-proxy-when-the-pattern-is-node-scoped-or-cluster-wide',
    parentSectionTitle: SECTION_KUBE_PROXY,
    labId: CKA_MODULE_5_6_LAB_ID,
    labUrl: CKA_MODULE_5_6_LAB_URL,
    sources: [VIRTUAL_IPS, DEBUG_SERVICE],
  },
];

export const CKA_MODULE_5_6_PACK: DailyPack = {
  id: 'cka-module-5.6',
  title: 'CKA Service Troubleshooting',
  subtitle:
    'Eight 3–5 minute units from CKA Module 5.6 — endpoints first, EndpointSlices, targetPort, NodePort, traffic policies, pending LoadBalancers, Ingress responses and kube-proxy.',
  parentModulePath: CKA_MODULE_5_6_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_5_6_PARENT_TITLE,
  labId: CKA_MODULE_5_6_LAB_ID,
  labUrl: CKA_MODULE_5_6_LAB_URL,
  units: CKA_MODULE_5_6_UNITS,
};
