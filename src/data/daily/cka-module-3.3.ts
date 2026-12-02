/**
 * Daily Dojo pack: eight units derived from CKA Module 3.3 (DNS & CoreDNS),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_3_3_PARENT_PATH = '/k8s/cka/part3-services-networking/module-3.3-dns/';
export const CKA_MODULE_3_3_PARENT_TITLE = 'Module 3.3: DNS & CoreDNS';
export const CKA_MODULE_3_3_LAB_ID = 'cka-3.3-dns';
export const CKA_MODULE_3_3_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.3-dns';

const DNS_PODS_SERVICES = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const POD_DNS_CONFIG = {
  title: "Kubernetes Docs: Pod's DNS Config",
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-dns-config',
};
const POD_HOSTNAME_SUBDOMAIN = {
  title: "Kubernetes Docs: Pod's hostname and subdomain fields",
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-hostname-and-subdomain-field',
};
const CUSTOMIZING_DNS = {
  title: 'Kubernetes Docs: Customizing DNS Service',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/',
};
const DEBUGGING_DNS = {
  title: 'Kubernetes Docs: Debugging DNS Resolution',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/',
};
const USING_COREDNS = {
  title: 'Kubernetes Docs: Using CoreDNS for Service Discovery',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/coredns/',
};
const HEADLESS_SERVICES = {
  title: 'Kubernetes Docs: Headless Services',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/#headless-services',
};
const EXTERNALNAME_SERVICES = {
  title: 'Kubernetes Docs: Service type ExternalName',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/#externalname',
};
const CONFIGMAP_UPDATES = {
  title: 'Kubernetes Docs: Mounted ConfigMaps are updated automatically',
  url: 'https://kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically',
};

export const CKA_MODULE_3_3_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-3-3-resolver-path',
    number: 1,
    title: 'Follow One Lookup From Pod to CoreDNS',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A Pod does not discover CoreDNS on its own. When kubelet creates the Pod sandbox it writes /etc/resolv.conf: under the default ClusterFirst policy the nameserver is the cluster DNS IP from kubelet configuration, the search list starts with <namespace>.svc.cluster.local, svc.cluster.local and cluster.local, and the options line says ndots:5. The nameserver is the ClusterIP of the kube-dns Service in kube-system; kubeadm gives it the tenth address of the Service CIDR, so 10.96.0.10 on a 10.96.0.0 range. Behind that Service run the CoreDNS Pods of the coredns Deployment, two replicas on kubeadm, labelled k8s-app=kube-dns for compatibility with the old add-on. CoreDNS answers cluster names from a watch on the API, so a lookup needs three things: the right resolver file, ready kube-dns endpoints, and CoreDNS able to read the API.',
    workedExample: {
      title: 'Check the three pieces of the path',
      language: 'bash',
      code: [
        'kubectl exec client -n dns-lab -- cat /etc/resolv.conf',
        '# search dns-lab.svc.cluster.local svc.cluster.local cluster.local',
        '# nameserver 10.96.0.10',
        '# options ndots:5',
        'kubectl get svc kube-dns -n kube-system',
        'kubectl get endpointslices -n kube-system -l kubernetes.io/service-name=kube-dns',
      ].join('\n'),
      takeaway:
        'Read the resolver file and the kube-dns EndpointSlices before assuming a numeric DNS address or a healthy CoreDNS.',
    },
    checks: [
      {
        id: 'cka-3-3-resolver-path-q1',
        prompt: 'CoreDNS Pods are Running, but the kube-dns Service has no endpoints in its EndpointSlices. What do clients see?',
        options: [
          {
            id: 'a',
            label: 'Lookups time out, because the Service IP has no ready backend to send the packet to.',
            correct: true,
            explanation:
              'Correct. Running is not ready: without ready endpoints the DNS packet has nowhere to go, so look at CoreDNS readiness first.',
          },
          {
            id: 'b',
            label: 'NXDOMAIN for every name, because CoreDNS has no records.',
            correct: false,
            explanation: 'NXDOMAIN is an answer from a DNS server. With no endpoints, no server receives the query at all.',
          },
          {
            id: 'c',
            label: 'Nothing changes, because kubelet sends queries straight to the CoreDNS Pod IPs.',
            correct: false,
            explanation: 'kubelet writes the Service ClusterIP as the nameserver, so clients depend on its endpoints.',
          },
        ],
      },
    ],
    parentAnchor: 'dns-architecture-in-kubernetes',
    parentSectionTitle: 'DNS Architecture in Kubernetes',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [DNS_PODS_SERVICES, DEBUGGING_DNS],
  },
  {
    id: 'cka-3-3-search-ndots',
    number: 2,
    title: 'Predict Where a Short Name Lands',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A name with fewer dots than ndots is relative, so the resolver tries the search domains first. With ndots:5, web from a Pod in team-a becomes web.team-a.svc.cluster.local first, then web.svc.cluster.local, then web.cluster.local, and only then web itself. That is why a short name reaches the Service in the caller\'s own namespace, and why another team creating a Service with the same name in your namespace silently redirects your traffic. web.shared expands through the same list until web.shared.svc.cluster.local matches. External names such as api.example.com also have fewer than five dots, so they cost several cluster lookups before the absolute query; a trailing dot makes a name absolute. Use service.namespace or the full name for cross-namespace dependencies, and debug from a Pod in the affected namespace.',
    workedExample: {
      title: 'Same name, two namespaces',
      language: 'bash',
      code: [
        '# Both dns-lab and dns-other have a Service called web.',
        'kubectl exec client -n dns-lab -- dig +short +search web',
        '# -> ClusterIP of web in dns-lab',
        'kubectl exec client -n dns-lab -- dig +short +search web.dns-other',
        '# -> ClusterIP of web in dns-other',
      ].join('\n'),
      takeaway: 'A bare name means "my namespace first"; name the namespace whenever the dependency lives elsewhere.',
    },
    checks: [
      {
        id: 'cka-3-3-search-ndots-q1',
        prompt: 'A Pod in staging runs curl api-service. Services named api-service exist in staging and production. Which one answers?',
        options: [
          {
            id: 'a',
            label: 'production, because the resolver picks the most recently created Service.',
            correct: false,
            explanation: 'DNS does not rank Services by age. The search list decides the order of the queries.',
          },
          {
            id: 'b',
            label: 'staging, because api-service.staging.svc.cluster.local is the first search candidate.',
            correct: true,
            explanation: 'Correct. The caller\'s namespace domain comes first, so the local Service shadows the other one.',
          },
          {
            id: 'c',
            label: 'Neither: a short name is ambiguous, so CoreDNS returns SERVFAIL.',
            correct: false,
            explanation: 'The resolver queries full names one at a time; CoreDNS never sees an ambiguous question.',
          },
        ],
      },
    ],
    parentAnchor: 'service-names-search-domains-and-records',
    parentSectionTitle: 'Service Names, Search Domains, and Records',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [DNS_PODS_SERVICES],
  },
  {
    id: 'cka-3-3-service-records',
    number: 3,
    title: 'Read A, Headless, SRV, and ExternalName Answers',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Each Service type publishes a different answer under <svc>.<ns>.svc.cluster.local. A ClusterIP Service returns its ClusterIP, whether or not any Pod is ready. A headless Service (clusterIP: None) returns the IPs of its ready Pods, so an empty answer points at the selector or readiness, not CoreDNS. A named port adds SRV records at _<port-name>._<protocol>.<svc>.<ns>.svc.cluster.local: for a ClusterIP Service one answer with the Service port and the Service name as target; for a headless Service one answer per ready endpoint, carrying the endpoint port (the resolved targetPort) and a per-endpoint name built from the hostname or the dashed Pod IP. An ExternalName Service answers with a CNAME to its externalName and proxies nothing.',
    workedExample: {
      title: 'Two SRV answers for the same named port',
      language: 'text',
      code: [
        '$ dig +short SRV _http._tcp.web.dns-lab.svc.cluster.local',
        '0 100 80 web.dns-lab.svc.cluster.local.',
        '$ dig +short SRV _http._tcp.web-headless.dns-lab.svc.cluster.local',
        '0 50 8080 10-244-0-7.web-headless.dns-lab.svc.cluster.local.',
        '0 50 8080 10-244-0-8.web-headless.dns-lab.svc.cluster.local.',
      ].join('\n'),
      takeaway: 'ClusterIP SRV gives the Service port; headless SRV gives each endpoint and its target port.',
    },
    checks: [
      {
        id: 'cka-3-3-service-records-q1',
        prompt: 'A Service has one port with no name. What does an SRV query for it return?',
        options: [
          {
            id: 'a',
            label: 'An SRV answer under _tcp.<svc>.<ns>.svc.cluster.local.',
            correct: false,
            explanation: 'The SRV name starts with the port name. Without one there is no label to publish under.',
          },
          {
            id: 'b',
            label: 'No SRV record: Kubernetes publishes SRV records only for named ports.',
            correct: true,
            explanation: 'Correct. Name the port, for example http, to get _http._tcp.<svc>.<ns>.svc.cluster.local.',
          },
        ],
      },
    ],
    parentAnchor: 'service-names-search-domains-and-records',
    parentSectionTitle: 'Service Names, Search Domains, and Records',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [DNS_PODS_SERVICES, HEADLESS_SERVICES, EXTERNALNAME_SERVICES],
  },
  {
    id: 'cka-3-3-pod-records',
    number: 4,
    title: 'Know What a Pod DNS Name Proves',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A Pod IP such as 10.244.1.5 in namespace default can be written as 10-244-1-5.default.pod.cluster.local. What CoreDNS returns depends on the pods option of its kubernetes plugin. disabled, the plugin default, returns NXDOMAIN. insecure, which kubeadm writes, returns the IP encoded in the name without checking that a Pod has it, so 10-0-0-99.dns-lab.pod.cluster.local answers 10.0.0.99 even when no such Pod exists. verified answers only for a real Pod in that namespace and costs a watch on every Pod. Stable per-Pod names come from somewhere else: spec.hostname plus spec.subdomain, with a headless Service of the same name as the subdomain in the namespace, publishes <hostname>.<subdomain>.<ns>.svc.cluster.local. StatefulSets use this to give web-0 and web-1 stable names.',
    workedExample: {
      title: 'An answer for a Pod that does not exist',
      language: 'bash',
      code: [
        'kubectl exec client -n dns-lab -- dig +short 10-0-0-99.dns-lab.pod.cluster.local',
        '# 10.0.0.99   (pods insecure: no Pod lookup was made)',
        'kubectl get configmap coredns -n kube-system -o jsonpath=\'{.data.Corefile}\' | grep pods',
        '#    pods insecure',
      ].join('\n'),
      takeaway: 'An IP-shaped Pod name proves nothing about a Pod under pods insecure; use Services or hostname plus subdomain for identity.',
    },
    checks: [
      {
        id: 'cka-3-3-pod-records-q1',
        prompt: 'Which Pod spec fields, together with a matching headless Service, give a Pod a stable DNS name?',
        options: [
          {
            id: 'a',
            label: 'spec.hostname and spec.subdomain, with a headless Service named like the subdomain.',
            correct: true,
            explanation: 'Correct. DNS then serves <hostname>.<subdomain>.<ns>.svc.cluster.local for that Pod.',
          },
          {
            id: 'b',
            label: 'metadata.name alone, because every Pod name is published under pod.cluster.local.',
            correct: false,
            explanation: 'The pod.cluster.local records are keyed by dashed IP, not by Pod name.',
          },
        ],
      },
    ],
    parentAnchor: 'dns-policies-pod-records-and-srv-lookups',
    parentSectionTitle: 'DNS Policies, Pod Records, and SRV Lookups',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [CUSTOMIZING_DNS, POD_HOSTNAME_SUBDOMAIN],
  },
  {
    id: 'cka-3-3-corefile',
    number: 5,
    title: 'Read the Corefile kubeadm Writes',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The coredns ConfigMap in kube-system holds the Corefile. kubeadm writes one server block for .:53 with errors, health (port 8080, lameduck 5s), ready (port 8181), kubernetes for cluster.local and the reverse zones with pods insecure, fallthrough for the reverse zones and ttl 30, prometheus on 9153, forward . /etc/resolv.conf, cache 30, loop, reload and loadbalance. Two details matter in practice. The cache block disables success and denial caching for cluster.local, so CoreDNS serves Service names from its live API watch and a new Service resolves at once; only external answers are cached, for up to 30 seconds. And forward reads the CoreDNS Pod\'s own resolv.conf, which is the node\'s, because the CoreDNS Pods run with dnsPolicy Default: external names leave through the node resolvers.',
    workedExample: {
      title: 'The cache block in the 1.37 kubeadm Corefile',
      language: 'text',
      code: [
        'forward . /etc/resolv.conf {',
        '   max_concurrent 1000',
        '}',
        'cache 30 {',
        '   disable success cluster.local',
        '   disable denial cluster.local',
        '}',
      ].join('\n'),
      takeaway: 'Cluster names are never cached by CoreDNS here; a stale Service answer comes from a client cache or TTL, not the cache plugin.',
    },
    checks: [
      {
        id: 'cka-3-3-corefile-q1',
        prompt: 'External names fail from every Pod while Service names resolve. Which Corefile line and which resolver file do you check first?',
        options: [
          {
            id: 'a',
            label: 'The kubernetes plugin and the client Pod\'s resolv.conf.',
            correct: false,
            explanation: 'Service names work, so the kubernetes plugin and the client path are already proven.',
          },
          {
            id: 'b',
            label: 'forward . /etc/resolv.conf and the node resolvers it reads through the CoreDNS Pod.',
            correct: true,
            explanation: 'Correct. External names go through forward to the node resolvers, so check those and the egress path.',
          },
        ],
      },
    ],
    parentAnchor: 'coredns-configuration-and-customization',
    parentSectionTitle: 'CoreDNS Configuration and Customization',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [CUSTOMIZING_DNS, USING_COREDNS],
  },
  {
    id: 'cka-3-3-safe-edit',
    number: 6,
    title: 'Edit CoreDNS Without Breaking Every Pod',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Plugin order in CoreDNS is fixed when CoreDNS is built, not by the line order in the Corefile: hosts runs before kubernetes, which runs before forward. A hosts block without its own zones is authoritative for the whole server block, so without fallthrough every Service name stops there and fails with SERVFAIL (hosts has no SOA to send NXDOMAIN). After you edit the ConfigMap, the kubelet updates the mounted file and the reload plugin checks every 30 seconds with up to 15 seconds of jitter; the docs say to allow two minutes. A good Corefile logs a new "Running configuration SHA512" line. A broken one logs "Corefile parse failed" or "Corefile changed but reload failed" and the old configuration keeps serving. Do not restart CoreDNS to apply an edit: a restarted Pod reads the broken Corefile and fails.',
    workedExample: {
      title: 'Safe edit sequence',
      language: 'bash',
      code: [
        'kubectl get configmap coredns -n kube-system -o yaml > coredns-before.yaml',
        'kubectl edit configmap coredns -n kube-system   # hosts { ... fallthrough }',
        'kubectl logs -n kube-system -l k8s-app=kube-dns --tail=5   # new SHA512 line?',
        'kubectl exec client -n dns-lab -- dig +short legacy-api.internal',
        'kubectl exec client -n dns-lab -- dig +short kubernetes.default.svc.cluster.local',
      ].join('\n'),
      takeaway: 'Save first, change one thing, confirm the reload in the logs, then test the new name and a cluster name.',
    },
    checks: [
      {
        id: 'cka-3-3-safe-edit-q1',
        prompt: 'After a Corefile typo, DNS still works and the logs say "Corefile parse failed". What is the right next step?',
        options: [
          {
            id: 'a',
            label: 'Run kubectl rollout restart deployment coredns so the change applies.',
            correct: false,
            explanation: 'New Pods read the broken Corefile at startup and fail, turning a harmless typo into an outage.',
          },
          {
            id: 'b',
            label: 'Fix or revert the ConfigMap, then wait for a new SHA512 line and verify names.',
            correct: true,
            explanation: 'Correct. reload kept the old configuration running; a corrected Corefile reloads without a restart.',
          },
        ],
      },
    ],
    parentAnchor: 'coredns-configuration-and-customization',
    parentSectionTitle: 'CoreDNS Configuration and Customization',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [CUSTOMIZING_DNS, CONFIGMAP_UPDATES],
  },
  {
    id: 'cka-3-3-debug',
    number: 7,
    title: 'Classify the DNS Failure Before You Fix It',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Test from a Pod in the affected namespace, because the search list depends on it. The Kubernetes debugging guide uses a dnsutils Pod from registry.k8s.io/e2e-test-images/agnhost:2.39, which has BIND dig, nslookup and host; nslookup and host follow the search list, dig does only with +search. Then classify the answer. NXDOMAIN is a reply that the name does not exist: check spelling, namespace and the full FQDN. A timeout means no reply: check CoreDNS endpoints, NetworkPolicy on UDP and TCP 53, and the CNI. SERVFAIL means the server could not finish: read CoreDNS logs, the system:coredns permissions, recent Corefile edits such as a hosts block without fallthrough, and upstream health. BusyBox nslookup applies the search list only to names without a dot, so its NXDOMAIN for web.default is a tool limit; retry with the FQDN.',
    workedExample: {
      title: 'Three questions that split the problem',
      language: 'bash',
      code: [
        'kubectl run dns-test -n staging --rm -i --restart=Never \\',
        '  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- \\',
        '  nslookup kubernetes.default.svc.cluster.local     # basic cluster path?',
        '# then the full FQDN of the failing Service, then its EndpointSlices',
      ].join('\n'),
      takeaway: 'A working FQDN with a failing short name points at search behavior or the tool, not CoreDNS.',
    },
    checks: [
      {
        id: 'cka-3-3-debug-q1',
        prompt: 'A Pod resolves web.default.svc.cluster.local, but HTTP to web:8080 times out. What next?',
        options: [
          {
            id: 'a',
            label: 'Restart CoreDNS, because the timeout mentions a host name.',
            correct: false,
            explanation: 'The lookup succeeded, so DNS is proven for this name; restarting CoreDNS risks a wider incident.',
          },
          {
            id: 'b',
            label: 'Check the Service ports, EndpointSlices, NetworkPolicy and whether the app listens.',
            correct: true,
            explanation: 'Correct. Resolution works, so the failure sits in the Service path or the application.',
          },
        ],
      },
    ],
    parentAnchor: 'debugging-dns-failures',
    parentSectionTitle: 'Debugging DNS Failures',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [DEBUGGING_DNS, DNS_PODS_SERVICES],
  },
  {
    id: 'cka-3-3-dns-policy',
    number: 8,
    title: 'Choose the Right dnsPolicy',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Pod without dnsPolicy gets ClusterFirst: cluster DNS answers cluster names and forwards the rest. Default is not the default; it copies the node resolver, which usually knows no Service names. On a hostNetwork Pod, ClusterFirst silently falls back to Default behavior, so a host-networked agent that needs Services must set ClusterFirstWithHostNet. None ignores every generated setting and uses only dnsConfig, which must then list at least one nameserver. dnsConfig works with every policy and is merged into the generated settings: at most 3 nameservers, 32 search domains and 2048 characters of search list. Prefer the narrow change, such as one ndots option on ClusterFirst, over replacing the nameserver, because public resolvers do not know cluster.local.',
    workedExample: {
      title: 'dnsPolicy None decides by search list, not namespace',
      language: 'yaml',
      code: [
        '# Pod in dns-lab',
        'dnsPolicy: None',
        'dnsConfig:',
        '  nameservers: ["10.96.0.10"]',
        '  searches: ["dns-other.svc.cluster.local"]',
        '  options: [{name: ndots, value: "2"}]',
        '# dig +short +search web  -> ClusterIP of web in dns-other',
      ].join('\n'),
      takeaway: 'With None you own every resolver line; the Pod namespace no longer shapes the search list.',
    },
    checks: [
      {
        id: 'cka-3-3-dns-policy-q1',
        prompt: 'A hostNetwork: true Pod with no dnsPolicy resolves example.com but not kubernetes.default.svc.cluster.local. Why?',
        options: [
          {
            id: 'a',
            label: 'ClusterFirst on a hostNetwork Pod falls back to the node resolver; set ClusterFirstWithHostNet.',
            correct: true,
            explanation: 'Correct. The node resolver handles public names but does not know the cluster domain.',
          },
          {
            id: 'b',
            label: 'hostNetwork Pods cannot reach any ClusterIP, so cluster DNS is impossible for them.',
            correct: false,
            explanation: 'ClusterFirstWithHostNet exists exactly so host-networked Pods can use cluster DNS.',
          },
        ],
      },
    ],
    parentAnchor: 'dns-policies-pod-records-and-srv-lookups',
    parentSectionTitle: 'DNS Policies, Pod Records, and SRV Lookups',
    labId: CKA_MODULE_3_3_LAB_ID,
    labUrl: CKA_MODULE_3_3_LAB_URL,
    sources: [DNS_PODS_SERVICES, POD_DNS_CONFIG],
  },
];

export const CKA_MODULE_3_3_PACK: DailyPack = {
  id: 'cka-module-3.3',
  title: 'CKA DNS and CoreDNS',
  subtitle:
    'Eight 3–5 minute units from CKA Module 3.3 — the resolver path, search lists and ndots, Service and Pod records, the kubeadm Corefile, safe CoreDNS edits, failure classification, and DNS policies.',
  parentModulePath: CKA_MODULE_3_3_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_3_3_PARENT_TITLE,
  labId: CKA_MODULE_3_3_LAB_ID,
  labUrl: CKA_MODULE_3_3_LAB_URL,
  units: CKA_MODULE_3_3_UNITS,
};
