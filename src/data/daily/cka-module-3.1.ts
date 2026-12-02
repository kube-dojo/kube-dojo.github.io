/**
 * Daily Dojo pack: eight units derived from CKA Module 3.1 (Services Deep-Dive),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_3_1_PARENT_PATH = '/k8s/cka/part3-services-networking/module-3.1-services/';
export const CKA_MODULE_3_1_PARENT_TITLE = 'Module 3.1: Services Deep-Dive';
export const CKA_MODULE_3_1_LAB_ID = 'cka-3.1-services';
export const CKA_MODULE_3_1_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.1-services';

const SERVICE = {
  title: 'Kubernetes Docs: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const VIRTUAL_IPS = {
  title: 'Kubernetes Docs: Virtual IPs and Service Proxies',
  url: 'https://kubernetes.io/docs/reference/networking/virtual-ips/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const CLUSTER_IP_ALLOCATION = {
  title: 'Kubernetes Docs: Service ClusterIP allocation',
  url: 'https://kubernetes.io/docs/concepts/services-networking/cluster-ip-allocation/',
};
const DNS_FOR_SERVICES = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const KUBECTL_EXPOSE = {
  title: 'Kubernetes Docs: kubectl expose',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/',
};
const SERVICE_API = {
  title: 'Kubernetes Docs: Service API reference',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/core/service-v1/',
};
const SERVICE_CIDR_API = {
  title: 'Kubernetes Docs: ServiceCIDR API reference',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/networking/service-cidr-v1/',
};

export const CKA_MODULE_3_1_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-3-1-stable-front-door',
    number: 1,
    title: 'A Service Is a Stable Front Door, Not a Pod',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Pods are disposable: a rollout or a reschedule gives the replacement a new IP, so a client that dials a Pod IP breaks on normal change. A Service is an API object with a stable name, usually a stable virtual IP (the ClusterIP), one or more ports, and a selector. The EndpointSlice controller keeps the backend list current: it lists the Pods that match the selector in the Service\'s namespace and marks each address ready or not. A Pod whose readiness probe fails stays in the EndpointSlice but is marked not ready, so new Service traffic skips it even though its labels still match. The ClusterIP is not a Pod IP and is usually not on any interface: kube-proxy rules on every node translate it to one ready backend, so ping proves nothing and a request to the Service port proves the path.',
    workedExample: {
      title: 'Front door versus backends',
      language: 'bash',
      code: [
        "kubectl get svc web -o jsonpath='{.spec.clusterIP}{\"\\n\"}'",
        '# 10.96.141.27          <- stable, from the Service range',
        'kubectl get endpointslices -l kubernetes.io/service-name=web',
        '# NAME        ADDRESSTYPE   PORTS   ENDPOINTS                 AGE',
        '# web-7x2kq   IPv4          80      10.244.1.4,10.244.1.5     3m',
      ].join('\n'),
      takeaway:
        'Clients depend on the Service name and ClusterIP; the EndpointSlice is the changing list of ready Pods behind them.',
    },
    checks: [
      {
        id: 'cka-3-1-stable-front-door-q1',
        prompt: 'One of three selected Pods fails its readiness probe. What happens to new requests to the Service?',
        options: [
          {
            id: 'a',
            label: 'They still reach all three Pods, because the labels still match the selector.',
            correct: false,
            explanation: 'Label matching puts the Pod in the EndpointSlice, but its endpoint is marked not ready and is skipped.',
          },
          {
            id: 'b',
            label: 'They go only to the two ready Pods until the third becomes ready again.',
            correct: true,
            explanation: 'Correct. Service routing uses ready endpoints, so readiness, not labels alone, decides who receives traffic.',
          },
          {
            id: 'c',
            label: 'The Service gets a new ClusterIP that excludes the unready Pod.',
            correct: false,
            explanation: 'The ClusterIP never changes with backend membership; only the endpoint list changes.',
          },
        ],
      },
    ],
    parentAnchor: 'service-identity-and-the-pod-churn-problem',
    parentSectionTitle: 'Service Identity and the Pod Churn Problem',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [SERVICE, ENDPOINT_SLICES],
  },
  {
    id: 'cka-3-1-pick-a-type',
    number: 2,
    title: 'Pick the Service Type From the Caller',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Start from who calls the workload. Only Pods inside the cluster: ClusterIP, the default when type is omitted. A node port reachable on every node: NodePort, which keeps its ClusterIP and adds a port from 30000-32767 by default. A cloud-managed external address: LoadBalancer, which is also a NodePort by default; a controller must provision it and write .status.loadBalancer.ingress, and until then kubectl shows EXTERNAL-IP <pending>, which is what a kind cluster without a load-balancer controller shows forever. A DNS alias for an external hostname: ExternalName, which has no ClusterIP, no selector and no proxying; CoreDNS answers with a CNAME. Clients that must see each Pod: a headless Service (clusterIP: None), whose DNS name returns the ready Pod IPs. HTTP routing for many apps belongs in Ingress or Gateway in front of ClusterIP Services.',
    workedExample: {
      title: 'What get svc shows for each type on kind',
      language: 'text',
      code: [
        'NAME           TYPE           CLUSTER-IP     EXTERNAL-IP                    PORT(S)',
        'web            ClusterIP      10.96.141.27   <none>                         80/TCP',
        'web-np         NodePort       10.96.20.4     <none>                         80:30080/TCP',
        'web-lb         LoadBalancer   10.96.77.9     <pending>                      80:31544/TCP',
        'web-headless   ClusterIP      None           <none>                         80/TCP',
        'web-alias      ExternalName   <none>         web.lab.svc.cluster.local      <none>',
      ].join('\n'),
      takeaway:
        'Choose the narrowest type that serves the caller; a task that asks for internal access is answered with ClusterIP, not a LoadBalancer.',
    },
    checks: [
      {
        id: 'cka-3-1-pick-a-type-q1',
        prompt: 'On a kind cluster, a new LoadBalancer Service shows EXTERNAL-IP <pending> for an hour. What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'The selector matches no Pods, so no address can be assigned.',
            correct: false,
            explanation: 'Backend membership does not decide the external address; an empty Service still gets one where a controller runs.',
          },
          {
            id: 'b',
            label: 'No load-balancer controller has written .status.loadBalancer.ingress; the node port underneath still works.',
            correct: true,
            explanation: 'Correct. kind runs no load-balancer controller by default, so the request is never fulfilled.',
          },
        ],
      },
    ],
    parentAnchor: 'choosing-the-right-service-type',
    parentSectionTitle: 'Choosing the Right Service Type',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [SERVICE, DNS_FOR_SERVICES],
  },
  {
    id: 'cka-3-1-ip-and-port-bands',
    number: 3,
    title: 'Read Where ClusterIPs and Node Ports Come From',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The API server creates a cluster-scoped ServiceCIDR named kubernetes from its --service-cluster-ip-range flag, and records every allocated ClusterIP as an IPAddress object named after the address, with the owning Service as its parent; both kinds are networking.k8s.io/v1. An administrator can add another ServiceCIDR when the range runs out, and a "provided IP is already allocated" error points you to kubectl get ipaddresses <ip>. Both allocators split their range into two bands. Automatic assignment starts in the upper band, leaving the lower band for values you request. The ClusterIP static band is min(max(16, size / 16), 256) addresses, so a /16 keeps 256; for the default node-port range 30000-32767 the static band is 30000-30085 and the dynamic band 30086-32767. That is why a fixed port such as 30080 rarely collides.',
    workedExample: {
      title: 'Find the range and the owner of an address',
      language: 'bash',
      code: [
        'kubectl get servicecidrs',
        '# NAME         CIDRS          AGE',
        '# kubernetes   10.96.0.0/16   12m',
        'kubectl get ipaddresses 10.96.0.10',
        '# NAME         PARENTREF',
        '# 10.96.0.10   services/kube-system/kube-dns',
      ].join('\n'),
      takeaway:
        'Service addresses are API objects now: read ServiceCIDRs for the range and IPAddresses for who holds an address.',
    },
    checks: [
      {
        id: 'cka-3-1-ip-and-port-bands-q1',
        prompt: 'On the default node-port range, which requested nodePort is least likely to collide with an automatic assignment?',
        options: [
          {
            id: 'a',
            label: '30080',
            correct: true,
            explanation: 'Correct. 30080 is in the static band 30000-30085, which automatic assignment avoids until the upper band is full.',
          },
          {
            id: 'b',
            label: '31500',
            correct: false,
            explanation: '31500 is in the dynamic band 30086-32767, where automatic assignments land first.',
          },
        ],
      },
    ],
    parentAnchor: 'where-clusterips-and-node-ports-come-from',
    parentSectionTitle: 'Where ClusterIPs and Node Ports Come From',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [CLUSTER_IP_ALLOCATION, SERVICE_CIDR_API, SERVICE],
  },
  {
    id: 'cka-3-1-port-targetport',
    number: 4,
    title: 'Map port to targetPort, by Number or by Name',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'port is what clients connect to on the Service; targetPort is where the traffic lands in each selected Pod. When targetPort is omitted it defaults to port, which breaks an app that listens elsewhere: the Service, DNS and endpoints all look fine and the client gets connection refused. targetPort may also be a name, such as http, that refers to a containerPort name in the Pod template; each Pod resolves it to its own number, so moving the app from 8080 to 9090 needs no Service change if the name stays. With more than one Service port, every port needs a name, names must be unique, and each must be a lowercase DNS label. Container port names are stricter: lowercase letters, digits and -, at most 15 characters, at least one letter.',
    workedExample: {
      title: 'A named targetPort',
      language: 'yaml',
      code: [
        '# Pod template',
        'ports:',
        '- name: http',
        '  containerPort: 8080',
        '# Service',
        'ports:',
        '- name: web',
        '  port: 80',
        '  targetPort: http   # resolves to 8080 in each Pod',
      ].join('\n'),
      takeaway:
        'When a Service works by name and fails by request, compare targetPort with the port the process really listens on.',
    },
    checks: [
      {
        id: 'cka-3-1-port-targetport-q1',
        prompt: 'A Service has port: 80 and no targetPort. The container listens on 3000. What do clients see?',
        options: [
          {
            id: 'a',
            label: 'Requests work, because Kubernetes reads the container port and forwards to 3000.',
            correct: false,
            explanation: 'Kubernetes does not inspect the process; an omitted targetPort simply copies port.',
          },
          {
            id: 'b',
            label: 'Connection refused: traffic is sent to port 80 in the Pod, where nothing listens.',
            correct: true,
            explanation: 'Correct. Set targetPort: 3000, or a container port name, to fix it.',
          },
        ],
      },
    ],
    parentAnchor: 'creating-services-and-mapping-ports',
    parentSectionTitle: 'Creating Services and Mapping Ports',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [SERVICE, SERVICE_API],
  },
  {
    id: 'cka-3-1-expose-vs-create',
    number: 5,
    title: 'expose Copies a Selector; create service Invents One',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'kubectl expose deployment web copies the Deployment\'s selector, so the Service selects that workload. Without --port it copies the container ports, and it fails with "couldn\'t find port via --port flag or introspection" when the workload declares none; without --target-port the target equals the port. It has no node-port flag: set nodePort in YAML or patch it in. kubectl create service clusterip|nodeport|loadbalancer|externalname builds a Service from scratch with the selector app=<service name>, which rarely matches an existing workload, so the Service gets an empty EndpointSlice. create service nodeport does accept --node-port. Repair a wrong selector in place with kubectl set selector service <name> app=web, then prove it from the EndpointSlice, not from the success message.',
    workedExample: {
      title: 'Spot and repair an invented selector',
      language: 'bash',
      code: [
        'kubectl create service clusterip web-broken --tcp=80:80',
        "kubectl get svc web-broken -o jsonpath='{.spec.selector}{\"\\n\"}'",
        '# {"app":"web-broken"}',
        'kubectl set selector service web-broken app=web',
        '# service/web-broken selector updated',
        'kubectl get endpointslices -l kubernetes.io/service-name=web-broken',
      ].join('\n'),
      takeaway:
        'Use expose for an existing workload; use create service when you also control the Pod labels.',
    },
    checks: [
      {
        id: 'cka-3-1-expose-vs-create-q1',
        prompt: 'A task asks for NodePort 30100 in front of Deployment api. Which approach gives the right selector and port?',
        options: [
          {
            id: 'a',
            label: 'kubectl expose deployment api --type=NodePort --port=80 --node-port=30100',
            correct: false,
            explanation: 'kubectl expose has no --node-port flag, so the command is rejected.',
          },
          {
            id: 'b',
            label: 'Expose the Deployment as NodePort, then set nodePort: 30100 in YAML or with a patch.',
            correct: true,
            explanation: 'Correct. expose copies the Deployment selector, and the patch or manifest sets the exact port.',
          },
          {
            id: 'c',
            label: 'kubectl create service nodeport api --tcp=80:80 --node-port=30100 and nothing else',
            correct: false,
            explanation: 'The port is right, but the selector is app=api, which matches only if the Pods carry that label.',
          },
        ],
      },
    ],
    parentAnchor: 'creating-services-and-mapping-ports',
    parentSectionTitle: 'Creating Services and Mapping Ports',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [KUBECTL_EXPOSE, SERVICE],
  },
  {
    id: 'cka-3-1-endpointslices',
    number: 6,
    title: 'Read EndpointSlices, Not the Deprecated Endpoints',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'EndpointSlices are the current endpoint API: each slice lists addresses with ready, serving and terminating conditions, the node name, and the resolved ports, and the label kubernetes.io/service-name links it to its Service. The v1 Endpoints API has been deprecated since Kubernetes 1.33: it is still served and will not be removed, but it cannot show dual-stack Services, carries no data for trafficDistribution, and truncates above 1000 endpoints. kubectl get endpoints still answers after printing a deprecation warning. A Service whose selector matches nothing has an EndpointSlice with no endpoints, shown as <unset>. A Service without a selector gets no slices at all: you write them yourself, with the service-name label, and Kubernetes never updates them, so stale IPs are yours to fix.',
    workedExample: {
      title: 'The two views of the same backends',
      language: 'bash',
      code: [
        'kubectl get endpointslices -l kubernetes.io/service-name=web',
        '# web-7x2kq   IPv4   80   10.244.1.4,10.244.1.5   3m',
        'kubectl get endpoints web',
        '# Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice',
        '# web   10.244.1.4:80,10.244.1.5:80   3m',
      ].join('\n'),
      takeaway:
        'An empty or missing EndpointSlice is the first evidence for a Service that resolves but has nowhere to send traffic.',
    },
    checks: [
      {
        id: 'cka-3-1-endpointslices-q1',
        prompt: 'Which statement about the v1 Endpoints API on a Kubernetes 1.37 cluster is true?',
        options: [
          {
            id: 'a',
            label: 'It was removed, so kubectl get endpoints returns an error.',
            correct: false,
            explanation: 'It is deprecated, not removed; the API server still serves it and adds a warning.',
          },
          {
            id: 'b',
            label: 'It is deprecated and truncates large Services, so EndpointSlices are the reliable view.',
            correct: true,
            explanation: 'Correct. EndpointSlices also carry conditions and the data newer routing features need.',
          },
        ],
      },
    ],
    parentAnchor: 'endpointslices-traffic-policy-and-kube-proxy-behavior',
    parentSectionTitle: 'EndpointSlices, Traffic Policy, and kube-proxy Behavior',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [ENDPOINT_SLICES, SERVICE],
  },
  {
    id: 'cka-3-1-local-vs-prefer',
    number: 7,
    title: 'Local Policies Remove Paths; Preferences Only Reorder Them',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'internalTrafficPolicy and externalTrafficPolicy default to Cluster: any node forwards to any ready endpoint. Local is a requirement: kube-proxy sends traffic only to endpoints on the receiving node, ready ones or, when none is ready, serving-and-terminating ones, and drops it, or does not forward it, when that node has neither. externalTrafficPolicy: Local preserves the client source IP; for a LoadBalancer it allocates healthCheckNodePort, which answers 503 on nodes without a local ready endpoint so the load balancer skips them. trafficDistribution is a preference: PreferSameZone keeps traffic in the client\'s zone when it can, and PreferSameNode tries the client\'s node, then its zone, then the cluster. Both have been GA since 1.35; PreferClose is the deprecated alias for PreferSameZone. A Local policy wins over trafficDistribution. Session affinity (ClientIP, default timeout 10800 seconds, at most 86400) only pins a client to a backend.',
    workedExample: {
      title: 'Same Service, two clients, policy Local',
      language: 'bash',
      code: [
        'kubectl patch svc web -p \'{"spec":{"internalTrafficPolicy":"Local"}}\'',
        'kubectl exec client-worker -- wget -qO- --timeout=3 http://web   # node has web Pods: page',
        'kubectl exec client-cp -- wget -qO- --timeout=3 http://web       # node has none:',
        '# wget: download timed out',
      ].join('\n'),
      takeaway:
        'If some nodes time out and others work after a policy change, compare Pod placement with the Local policy before touching DNS.',
    },
    checks: [
      {
        id: 'cka-3-1-local-vs-prefer-q1',
        prompt: 'You want cache traffic to stay on the client\'s node when possible but never fail when it cannot. Which setting fits?',
        options: [
          {
            id: 'a',
            label: 'internalTrafficPolicy: Local',
            correct: false,
            explanation: 'Local drops traffic on nodes without a local endpoint, so some clients would fail.',
          },
          {
            id: 'b',
            label: 'trafficDistribution: PreferSameNode',
            correct: true,
            explanation: 'Correct. It prefers a local endpoint and falls back to the zone, then the whole cluster.',
          },
          {
            id: 'c',
            label: 'sessionAffinity: ClientIP',
            correct: false,
            explanation: 'Affinity pins a client to one backend wherever it runs; it says nothing about locality.',
          },
        ],
      },
    ],
    parentAnchor: 'endpointslices-traffic-policy-and-kube-proxy-behavior',
    parentSectionTitle: 'EndpointSlices, Traffic Policy, and kube-proxy Behavior',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [VIRTUAL_IPS, SERVICE_API],
  },
  {
    id: 'cka-3-1-trace-layers',
    number: 8,
    title: 'Trace a Failing Service Layer by Layer',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Walk the path in order and name the layer each command proves: the Service contract (type, ClusterIP, port, namespace), the selector against Pod labels, the EndpointSlice, an in-cluster DNS and HTTP test from a temporary BusyBox Pod, the Pod socket, the node data plane, then the external entry. The error shape is evidence. An immediate connection refused with an empty EndpointSlice means no endpoints, because kube-proxy in iptables mode rejects such traffic; refused with endpoints present points at targetPort or the process. A timeout points at a hung Pod, a NetworkPolicy, or a Local policy on a node without a local endpoint. Only then read node rules: iptables mode is still the default on Linux when no mode is set, nftables keeps one table named kube-proxy, and ipvs has been deprecated since 1.35.',
    workedExample: {
      title: 'Node rules for one Service, by mode',
      language: 'bash',
      code: [
        'sudo iptables-save | grep "default/web cluster IP"     # iptables mode',
        'sudo nft list table ip kube-proxy | grep 10.96.141.27  # nftables mode',
        'sudo ipvsadm -Ln -t 10.96.141.27:80                     # deprecated ipvs mode',
      ].join('\n'),
      takeaway:
        'Write the smallest observation before fixing anything, for example "DNS resolves, the EndpointSlice is empty, the client is refused".',
    },
    checks: [
      {
        id: 'cka-3-1-trace-layers-q1',
        prompt: 'A client gets an immediate "Connection refused" from a ClusterIP Service, and its EndpointSlice shows <unset>. Where is the fault?',
        options: [
          {
            id: 'a',
            label: 'In the selector, labels or readiness: the Service has no ready backend, and kube-proxy rejects the traffic.',
            correct: true,
            explanation: 'Correct. Compare the selector with Pod labels in the same namespace and check readiness.',
          },
          {
            id: 'b',
            label: 'In CoreDNS, because the name must have resolved to the wrong address.',
            correct: false,
            explanation: 'The client reached the ClusterIP and was refused by its rules; DNS did its job.',
          },
        ],
      },
    ],
    parentAnchor: 'worked-example-trace-a-service-failure-end-to-end',
    parentSectionTitle: 'Worked Example: Trace a Service Failure End to End',
    labId: CKA_MODULE_3_1_LAB_ID,
    labUrl: CKA_MODULE_3_1_LAB_URL,
    sources: [VIRTUAL_IPS, ENDPOINT_SLICES],
  },
];

export const CKA_MODULE_3_1_PACK: DailyPack = {
  id: 'cka-module-3.1',
  title: 'CKA Services',
  subtitle:
    'Eight 3–5 minute units from CKA Module 3.1 — Service types, ClusterIP and node-port allocation, port mapping, imperative selectors, EndpointSlices, traffic policies, and layer-by-layer debugging.',
  parentModulePath: CKA_MODULE_3_1_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_3_1_PARENT_TITLE,
  labId: CKA_MODULE_3_1_LAB_ID,
  labUrl: CKA_MODULE_3_1_LAB_URL,
  units: CKA_MODULE_3_1_UNITS,
};
